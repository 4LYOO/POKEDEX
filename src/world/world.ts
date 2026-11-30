import { useEffect, useState } from 'react'
import { useDataFile } from '../data/hooks'
import { useSettings } from '../state/settings'
import type { Roster } from './roster'

/** Jeux couverts par les données « monde » (groupes de versions), dans l'ordre de sortie. */
export const WORLD_GAMES = [
  'red-blue',
  'yellow',
  'gold-silver',
  'crystal',
  'ruby-sapphire',
  'emerald',
  'firered-leafgreen',
  'diamond-pearl',
  'platinum',
  'heartgold-soulsilver',
  'black-white',
  'black-2-white-2',
  'x-y',
  'omega-ruby-alpha-sapphire',
  'sun-moon',
  'ultra-sun-ultra-moon',
  'lets-go-pikachu-lets-go-eevee',
  'sword-shield',
  'brilliant-diamond-shining-pearl',
  'legends-arceus',
  'scarlet-violet',
  'legends-za',
] as const

export type WildEntry = { p: number | null; n: string; lv?: string; r?: string; v?: string }
export type PlaceItem = { n: string; id: number | null; q?: number; how?: string; k?: string }
export type Place = {
  id: string
  name: string
  kind: string
  region?: string
  exits?: Partial<Record<'n' | 's' | 'e' | 'w', string[]>>
  inside?: string[]
  items: PlaceItem[]
  wild: { m: string; list: WildEntry[] }[]
  xy?: [number, number]
}
export type WorldGame = { game: string; places: Place[] }

export type TrainerMember = { p: number | null; n: string; lv?: number; item?: number | string; ab?: number | string; mv: (number | string)[] }
export type Trainer = { id: string; name: string; role: 'gym' | 'elite' | 'champion' | 'rival'; teams: { g: string[]; role?: Trainer['role']; label?: string; title?: string; img?: string; party: TrainerMember[] }[] }

export const ROLE_LABELS: Record<Trainer['role'], string> = {
  gym: 'Champions d’Arène',
  elite: 'Conseil 4',
  champion: 'Maîtres de la Ligue',
  rival: 'Rivaux',
}

/** Titre d'une catégorie dans un jeu : à Alola, le Tour des Îles remplace les Arènes. */
export const roleLabel = (role: Trainer['role'], game: string) =>
  role === 'gym' && (game === 'sun-moon' || game === 'ultra-sun-ultra-moon') ? 'Capitaines et Doyens (Tour des Îles)' : ROLE_LABELS[role]

const KEY = 'pokedex.worldGame'

/** Jeu affiché dans les pages « monde » : jeu sélectionné s'il est couvert, sinon le dernier choisi ici. */
export function useWorldGame(): [string, (g: string) => void] {
  const { settings } = useSettings()
  const fromSettings = (WORLD_GAMES as readonly string[]).includes(settings.gameId) ? settings.gameId : null
  const [game, setGame] = useState<string>(() => fromSettings ?? localStorage.getItem(KEY) ?? 'red-blue')
  useEffect(() => {
    if (fromSettings) setGame(fromSettings)
  }, [fromSettings])
  useEffect(() => {
    try {
      localStorage.setItem(KEY, game)
    } catch {
      /* stockage indisponible */
    }
  }, [game])
  return [game, setGame]
}

export const useWorld = (game: string) => useDataFile<WorldGame>(`world/${game}.json`)
export const useTrainers = () => useDataFile<{ trainers: Trainer[]; roster?: Roster; fetchedAt: string }>('world/trainers.json')

/** « 50 » → « 50 % » ; textes (« Apparition rare ») inchangés. */
export const rateLabel = (r?: string) => (!r ? null : /^\d+(\.\d+)?$/.test(r) ? `${r} %` : r)

/** Objets de tous les lieux d'un jeu, regroupés par nom. */
export function itemsIndex(world: WorldGame) {
  const map = new Map<string, { name: string; id: number | null; places: { place: Place; item: PlaceItem }[] }>()
  for (const place of world.places)
    for (const item of place.items) {
      const e = map.get(item.n) ?? { name: item.n, id: item.id, places: [] }
      e.places.push({ place, item })
      map.set(item.n, e)
    }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'))
}
