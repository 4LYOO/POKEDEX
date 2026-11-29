import type { TypeId } from './types'

/**
 * Échantillon de maquette pour valider le design à l'étape 1.
 * Remplacé par les vraies données à l'étape 2.
 */
export type MockPokemon = {
  id: number
  fr: string
  en: string
  category: string
  types: TypeId[]
  stats: [number, number, number, number, number, number]
}

export const MOCK_POKEMON: MockPokemon[] = [
  { id: 1, fr: 'Bulbizarre', en: 'Bulbasaur', category: 'Pokémon Graine', types: ['grass', 'poison'], stats: [45, 49, 49, 65, 65, 45] },
  { id: 4, fr: 'Salamèche', en: 'Charmander', category: 'Pokémon Lézard', types: ['fire'], stats: [39, 52, 43, 60, 50, 65] },
  { id: 7, fr: 'Carapuce', en: 'Squirtle', category: 'Pokémon Minitortue', types: ['water'], stats: [44, 48, 65, 50, 64, 43] },
  { id: 25, fr: 'Pikachu', en: 'Pikachu', category: 'Pokémon Souris', types: ['electric'], stats: [35, 55, 40, 50, 50, 90] },
  { id: 35, fr: 'Mélofée', en: 'Clefairy', category: 'Pokémon Fée', types: ['fairy'], stats: [70, 45, 48, 60, 65, 35] },
  { id: 94, fr: 'Ectoplasma', en: 'Gengar', category: 'Pokémon Ombre', types: ['ghost', 'poison'], stats: [60, 65, 60, 130, 75, 110] },
  { id: 133, fr: 'Évoli', en: 'Eevee', category: 'Pokémon Évolutif', types: ['normal'], stats: [55, 55, 50, 45, 65, 55] },
  { id: 149, fr: 'Dracolosse', en: 'Dragonite', category: 'Pokémon Dragon', types: ['dragon', 'flying'], stats: [91, 134, 95, 100, 100, 80] },
]

export const STAT_LABELS = ['PV', 'Attaque', 'Défense', 'Atq. Spé.', 'Déf. Spé.', 'Vitesse']
export const STAT_SHORT = ['PV', 'Atq', 'Déf', 'SpA', 'SpD', 'Vit']

export const pad = (n: number) => String(n).padStart(4, '0')
