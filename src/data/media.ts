import { useEffect, useMemo, useState } from 'react'
import { useSettings } from '../state/settings'
import { loadData } from './store'

const BASE = import.meta.env.BASE_URL

export type SpriteSet = {
  key: string
  label: string
  vgs: string[]
  pixel: boolean
  /** Extension des animations d'origine (gif ou png animé) */
  animExt?: string
  front: number[]
  shiny: number[]
  anim: number[]
  animShiny: number[]
  /** Poids total des fichiers (octets) */
  bytes?: number
}
export type Media = {
  sets: SpriteSet[]
  forms: number[]
  formsShiny: number[]
  cries: { latest: number[]; legacy: number[]; bytes?: number }
}

/** Manifeste des médias (sprites par jeu, animations, formes, cris), chargé à la demande. */
let mediaCache: Media | null = null
export function useMedia(): Media | null {
  const [media, setMedia] = useState<Media | null>(mediaCache)
  useEffect(() => {
    if (mediaCache) return
    loadData<Media>('media.json')
      .then((m) => {
        mediaCache = m
        setMedia(m)
      })
      .catch(() => setMedia({ sets: [], forms: [], formsShiny: [], cries: { latest: [], legacy: [] } }))
  }, [])
  return media
}

export const spriteUrl = (set: string, id: number, shiny: boolean, animated: boolean, animExt = 'gif') =>
  `${BASE}img/${animated ? 'a' : 'v'}/${set}/${shiny ? 's/' : ''}${id}.${animated ? animExt : 'webp'}`
export const formImageUrl = (formId: number, shiny: boolean) => `${BASE}img/form/${shiny ? 's/' : ''}${formId}.webp`
export const cryUrl = (id: number, legacy: boolean) => `${BASE}audio/${legacy ? 'legacy' : 'latest'}/${id}.m4a`

export type GameSprite = { set: SpriteSet; url: string; animated: boolean; pixel: boolean }

/**
 * Sprite à afficher pour un jeu : animé si possible, sinon fixe.
 * Jeux récents sans animation propre : modèle 3D animé si disponible.
 */
export function spriteForGame(
  media: Media,
  vgKey: string | null,
  id: number,
  shiny: boolean,
  versionKey = '',
  animated = true,
): GameSprite | null {
  if (!vgKey) return null
  // Sprites propres à une version (ex. Or / Argent), sinon ceux du jeu
  const set = media.sets.find((s) => versionKey && s.key === versionKey) ?? media.sets.find((s) => s.vgs.includes(vgKey))
  if (!set) return null
  const has = (list: number[]) => list.includes(id)
  if (animated && has(shiny ? set.animShiny : set.anim))
    return { set, url: spriteUrl(set.key, id, shiny, true, set.animExt), animated: true, pixel: set.pixel }
  if (has(shiny ? set.shiny : set.front)) return { set, url: spriteUrl(set.key, id, shiny, false), animated: false, pixel: set.pixel }
  return null
}

/** Sprite fixe du jeu sélectionné, pour les listes (null si le jeu n'en a pas pour ce Pokémon). */
export function useListSprite(): (id: number) => GameSprite | null {
  const media = useMedia()
  const { settings } = useSettings()
  const vg = settings.gameId === 'all' ? null : settings.gameId
  return useMemo(() => {
    if (!media || !vg) return () => null
    // Index rapide : un Set par liste
    const set = media.sets.find((s) => settings.version && s.key === settings.version) ?? media.sets.find((s) => s.vgs.includes(vg))
    if (!set) return () => null
    const shiny = settings.shinyAll
    const available = new Set(shiny ? set.shiny : set.front)
    return (id: number) => (available.has(id) ? { set, url: spriteUrl(set.key, id, shiny, false), animated: false, pixel: set.pixel } : null)
  }, [media, vg, settings.version, settings.shinyAll])
}

/** Modèle 3D animé (tous jeux). */
export function animatedModel(media: Media, id: number, shiny: boolean): string | null {
  const set = media.sets.find((s) => s.key === 'showdown')
  if (!set) return null
  return (shiny ? set.animShiny : set.anim).includes(id) ? spriteUrl('showdown', id, shiny, true, set.animExt) : null
}
