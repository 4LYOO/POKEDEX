/** Structure des fichiers produits par scripts/build-data.ts (public/data/). */
export type Names = { fr: string; en: string }

export type GameData = {
  id: number
  key: string
  gen: number
  order: number
  n: Names
  versions: { id: number; key: string; n: Names }[]
  regions?: string[]
  dexes?: number[]
  /** DLC : identifiant du jeu de base (ses attaques et descriptions y sont rangées) */
  parent?: string
  spinOff?: boolean
  japanOnly?: boolean
}

export type Pokedex = {
  id: number
  key: string
  n: Names
  region?: string
  main?: boolean
  /** [espèce, numéro régional], dans l'ordre régional */
  e?: [number, number][]
}

export type TypeData = { id: number; key: string; gen: number; n: Names }

/** Table d'efficacité : m[attaque][défense] = multiplicateur (seulement s'il diffère de 1) */
export type TypeChart = { types: number[]; m: Record<number, Record<number, number>> }

export type Species = {
  id: number
  key: string
  n: Names
  g?: Names
  gen: number
  from?: number
  chain?: number
  color?: number
  shape?: number
  habitat?: number
  /** -1 : asexué ; sinon nombre de huitièmes de femelles */
  gender: number
  capture: number
  happy?: number
  hatch?: number
  growth: number
  eggs?: number[]
  genderDiff?: boolean
  baby?: boolean
  legendary?: boolean
  mythical?: boolean
  ultraBeast?: boolean
  paradox?: boolean
  starter?: boolean
  order: number
  /** Numéros dans chaque Pokédex régional : { idPokédex: numéro } */
  dex?: Record<number, number>
  /** Variétés (identifiants Pokémon) */
  v: number[]
}

export type Pokemon = {
  id: number
  key: string
  sp: number
  def?: boolean
  /** Nom propre de la variété (« Méga-Dracaufeu X ») */
  n?: Names
  /** Nom de la forme (« Forme d'Alola ») */
  fn?: Names
  kind?: 'mega' | 'gmax' | 'primal' | 'regional' | 'alt'
  region?: 'alola' | 'galar' | 'hisui' | 'paldea'
  /** Taille en décimètres, poids en hectogrammes */
  h?: number
  /** Poids en hectogrammes ; null : non indiqué dans les jeux (Gigamax) */
  w?: number | null
  xp?: number
  t: number[]
  /** Stats de base : PV, Atq, Déf, Atq Spé, Déf Spé, Vit */
  s: number[]
  ev: number[]
  /** Talents : [id] ou [id, 1] si caché */
  a: ([number] | [number, 1])[]
  /** Historique des types : valables jusqu'à la génération `until` incluse */
  tp?: { until: number; t: number[] }[]
  /** Historique des stats (index 0-5 ; 8 = Spécial de la 1re génération) */
  stp?: { until: number; s: Record<number, number> }[]
  /** Historique des talents : [id, caché, emplacement] */
  ap?: { until: number; a: [number, number, number][] }[]
  forms: number[]
}

export type Form = {
  id: number
  key: string
  fk?: string
  p: number
  def?: boolean
  battle?: boolean
  mega?: boolean
  vg?: number
  n?: Names
  full?: Names
  t?: number[]
}

export type Nature = { id: number; key: string; n: Names; up: number; down: number }

export type Core = {
  meta: {
    version: string
    builtAt: string
    source: { pokeapi: string; sprites: string }
    counts: Record<'species' | 'pokemon' | 'forms' | 'moves' | 'abilities' | 'items', number>
  }
  games: GameData[]
  pokedexes: Pokedex[]
  types: TypeData[]
  typeCharts: Record<'1' | '2' | '6', TypeChart>
  natures: Nature[]
  labels: Record<string, unknown>
  abilityNames: Record<number, Names>
  species: Species[]
  pokemon: Pokemon[]
  forms: Form[]
  evolutions: Record<number, Record<string, unknown>[]>
}

export type GameReport = {
  key: string
  n: Names
  gen: number
  spinOff: boolean
  dlc: string | null
  japanOnly?: boolean
  dexSize: number
  noDex: boolean
  movesMissing: number
  noLearnset: boolean
  flavorMissing: number
  flavorEnglishOnly: number
  noEncounters: boolean
  /** Origine des lieux : PokéAPI, ou tables extraites des jeux (PKHeX, sans taux) */
  encounterSource?: 'pokeapi' | 'pkhex'
  /** Les deux versions partagent une seule table (Écarlate / Violet) */
  encounterVersionsMerged?: boolean
}
