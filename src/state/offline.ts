import type { Core } from '../data/schema'
import { cryUrl, spriteUrl, type Media } from '../data/media'
import { imageUrl } from '../data/store'

/**
 * Téléchargement pour le hors ligne : les fichiers sont rangés dans les mêmes caches que ceux
 * du service worker (pokedex-images, pokedex-audio), qui les sert ensuite sans connexion.
 * Tout reste sur l'appareil ; seules des ressources de l'appli elle-même sont demandées.
 */
export const IMAGE_CACHE = 'pokedex-images'
export const AUDIO_CACHE = 'pokedex-audio'

export type Pack = { key: string; label: string; detail: string; bytes: number; urls: string[]; cache: string }

export type ImagesInfo = { bytes: Record<'thumb' | 'art' | 'shiny', number>; missing: Record<'thumb' | 'art' | 'shiny', number[]> }

export function offlinePacks(core: Core, images: ImagesInfo, media: Media, gameKey: string | null, version: string): Pack[] {
  const ids = core.pokemon.map((p) => p.id)
  const without = (list: number[]) => {
    const missing = new Set(list)
    return ids.filter((id) => !missing.has(id))
  }
  const packs: Pack[] = [
    {
      key: 'art',
      label: 'Artworks',
      detail: `${without(images.missing.art).length} illustrations officielles`,
      bytes: images.bytes.art,
      urls: without(images.missing.art).map((id) => imageUrl('art', id)),
      cache: IMAGE_CACHE,
    },
    {
      key: 'shiny',
      label: 'Artworks shiny',
      detail: `${without(images.missing.shiny).length} illustrations chromatiques`,
      bytes: images.bytes.shiny,
      urls: without(images.missing.shiny).map((id) => imageUrl('shiny', id)),
      cache: IMAGE_CACHE,
    },
  ]
  const set = gameKey ? (media.sets.find((s) => version && s.key === version) ?? media.sets.find((s) => s.vgs.includes(gameKey))) : null
  if (set) {
    const urls = [
      ...set.front.map((id) => spriteUrl(set.key, id, false, false)),
      ...set.shiny.map((id) => spriteUrl(set.key, id, true, false)),
      ...set.anim.map((id) => spriteUrl(set.key, id, false, true, set.animExt)),
      ...set.animShiny.map((id) => spriteUrl(set.key, id, true, true, set.animExt)),
    ]
    packs.push({
      key: `set-${set.key}`,
      label: `Sprites : ${set.label}`,
      detail: `${urls.length} sprites du jeu sélectionné${set.anim.length ? ', animés compris' : ''}`,
      bytes: set.bytes ?? 0,
      urls,
      cache: IMAGE_CACHE,
    })
  }
  packs.push({
    key: 'cries',
    label: 'Cris',
    detail: `${media.cries.latest.length} cris actuels et ${media.cries.legacy.length} cris d’origine`,
    bytes: media.cries.bytes ?? 0,
    urls: [...media.cries.latest.map((id) => cryUrl(id, false)), ...media.cries.legacy.map((id) => cryUrl(id, true))],
    cache: AUDIO_CACHE,
  })
  return packs
}

/** Nombre de fichiers d'un ensemble déjà présents dans le cache. */
export async function cachedCount(pack: Pack): Promise<number> {
  if (!('caches' in window)) return 0
  const cache = await caches.open(pack.cache)
  const keys = new Set((await cache.keys()).map((r) => new URL(r.url).pathname))
  return pack.urls.filter((u) => keys.has(new URL(u, location.href).pathname)).length
}

/**
 * Télécharge les fichiers manquants (6 à la fois). Interrompable via `signal`.
 * Demande au navigateur de conserver ces données (stockage persistant) quand c'est possible.
 */
export async function downloadPack(pack: Pack, onProgress: (done: number, total: number) => void, signal: AbortSignal): Promise<{ failed: number }> {
  if (!('caches' in window)) throw new Error('Le stockage hors ligne n’est pas disponible dans ce navigateur.')
  await navigator.storage?.persist?.().catch(() => false)
  const cache = await caches.open(pack.cache)
  const present = new Set((await cache.keys()).map((r) => new URL(r.url).pathname))
  const todo = pack.urls.filter((u) => !present.has(new URL(u, location.href).pathname))
  let done = pack.urls.length - todo.length
  let failed = 0
  onProgress(done, pack.urls.length)
  const queue = [...todo]
  await Promise.all(
    Array.from({ length: 6 }, async () => {
      while (queue.length && !signal.aborted) {
        const url = queue.shift()!
        try {
          const res = await fetch(url, { signal })
          if (res.ok) await cache.put(url, res)
          else failed++
        } catch {
          if (signal.aborted) return
          failed++
        }
        onProgress(++done, pack.urls.length)
      }
    }),
  )
  return { failed }
}

/** Espace utilisé et disponible (estimation du navigateur). */
export async function storageEstimate(): Promise<{ usage: number; quota: number } | null> {
  const e = await navigator.storage?.estimate?.().catch(() => null)
  return e && e.usage !== undefined && e.quota !== undefined ? { usage: e.usage, quota: e.quota } : null
}

/** Vide les images et cris téléchargés (les données et l'appli restent installées). */
export async function clearDownloads() {
  if (!('caches' in window)) return
  await Promise.all([caches.delete(IMAGE_CACHE), caches.delete(AUDIO_CACHE)])
}

export const formatBytes = (n: number) =>
  n >= 1e9 ? `${(n / 1e9).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go` : n >= 1e6 ? `${Math.round(n / 1e6)} Mo` : `${Math.max(1, Math.round(n / 1e3))} Ko`
