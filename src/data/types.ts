export type TypeId =
  | 'normal' | 'fire' | 'water' | 'grass' | 'electric' | 'ice' | 'fighting' | 'poison' | 'ground'
  | 'flying' | 'psychic' | 'bug' | 'rock' | 'ghost' | 'dragon' | 'dark' | 'steel' | 'fairy'

export const TYPE_NAMES: Record<TypeId, { fr: string; en: string }> = {
  normal: { fr: 'Normal', en: 'Normal' },
  fire: { fr: 'Feu', en: 'Fire' },
  water: { fr: 'Eau', en: 'Water' },
  grass: { fr: 'Plante', en: 'Grass' },
  electric: { fr: 'Électrik', en: 'Electric' },
  ice: { fr: 'Glace', en: 'Ice' },
  fighting: { fr: 'Combat', en: 'Fighting' },
  poison: { fr: 'Poison', en: 'Poison' },
  ground: { fr: 'Sol', en: 'Ground' },
  flying: { fr: 'Vol', en: 'Flying' },
  psychic: { fr: 'Psy', en: 'Psychic' },
  bug: { fr: 'Insecte', en: 'Bug' },
  rock: { fr: 'Roche', en: 'Rock' },
  ghost: { fr: 'Spectre', en: 'Ghost' },
  dragon: { fr: 'Dragon', en: 'Dragon' },
  dark: { fr: 'Ténèbres', en: 'Dark' },
  steel: { fr: 'Acier', en: 'Steel' },
  fairy: { fr: 'Fée', en: 'Fairy' },
}

export const typeColor = (t: TypeId) => `var(--type-${t})`

/** Identifiants PokéAPI des types (1 à 18) → clés. */
const TYPE_KEYS: TypeId[] = [
  'normal', 'fighting', 'flying', 'poison', 'ground', 'rock', 'bug', 'ghost', 'steel',
  'fire', 'water', 'grass', 'electric', 'psychic', 'ice', 'dragon', 'dark', 'fairy',
]
export const typeKey = (id: number): TypeId => TYPE_KEYS[id - 1]

/** Abréviations pour la table des types (en-têtes compacts). */
export const TYPE_ABBR: Record<TypeId, string> = {
  normal: 'NOR', fire: 'FEU', water: 'EAU', grass: 'PLA', electric: 'ÉLE', ice: 'GLA',
  fighting: 'COM', poison: 'POI', ground: 'SOL', flying: 'VOL', psychic: 'PSY', bug: 'INS',
  rock: 'ROC', ghost: 'SPE', dragon: 'DRA', dark: 'TÉN', steel: 'ACI', fairy: 'FÉE',
}

/** Clé → identifiant PokéAPI. */
export const typeIdOf = (key: TypeId) => TYPE_KEYS.indexOf(key) + 1
