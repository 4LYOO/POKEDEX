import type { Filters } from '../data/filter'

/** Un membre d'équipe. Tout est stocké localement (IndexedDB). */
export type Member = {
  uid: string
  /** Variété (identifiant Pokémon : forme comprise) */
  pokemonId: number
  nickname: string
  level: number
  gender: 'M' | 'F' | 'N'
  shiny: boolean
  ability: number | null
  item: number | null
  nature: number | null
  /** EV (Gén. 3+), stat exp (Gén. 1-2) ou AV (Let's Go), dans l'ordre PV, Atq, Déf, SpA, SpD, Vit */
  evs: number[]
  /** IV (0-31) ou DV (0-15, Gén. 1-2) */
  ivs: number[]
  moves: (number | null)[]
  tera: number | null
  /** Variété Méga utilisée en combat (identifiant Pokémon), si activée */
  mega: number | null
  gmax: boolean
}

export type Constraints = {
  /** Seulement le Pokédex régional du jeu */
  regionalOnly: boolean
  /** Filtres du Pokédex repris au moment de l'activation (ex. monotype Eau) */
  filters: Filters | null
  excludeLegendary: boolean
  excludeMythical: boolean
  excludeParadox: boolean
  speciesClause: boolean
  itemClause: boolean
}

/** Formats de Pokémon Champions. */
export type ChampionsFormat = 'doubles' | 'singles'
export const FORMAT_LABELS: Record<ChampionsFormat, string> = { doubles: 'Double · 4 sur 6', singles: 'Simple · 3 sur 6' }

export type Team = {
  id: string
  name: string
  /** Groupe de versions, ou 'all' */
  gameKey: string
  /** Pokémon Champions : double (VGC, 4 sur 6) ou simple (3 sur 6) */
  format?: ChampionsFormat
  tags: string[]
  order: number
  constraints: Constraints
  members: Member[]
  createdAt: number
  updatedAt: number
}

export const DEFAULT_CONSTRAINTS: Constraints = {
  regionalOnly: false,
  filters: null,
  excludeLegendary: false,
  excludeMythical: false,
  excludeParadox: false,
  speciesClause: true,
  itemClause: false,
}

export const MAX_MEMBERS = 6

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`)
