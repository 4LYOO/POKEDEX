import { describe, expect, it } from 'vitest'
import { peResolver } from './build-maps'

describe('Cartes des jeux', () => {
  const places = [
    { id: 'route-1-kanto', name: 'Route 1 (Kanto)', en: 'Route 1' },
    { id: 'chenal-19', name: 'Chenal 19' },
    { id: 'pavonnay', name: 'Pavonnay', en: 'Floccesy Town' },
    { id: 'tour-radio-de-kanto', name: 'Tour Radio de Kanto', en: 'Lavender Radio Tower' },
    { id: 'route-4-alola', name: 'Route 4 (Alola)' },
  ]
  const resolve = peResolver(places)
  it('rattache les titres de Pokéarth aux lieux du jeu', () => {
    expect(resolve('Route 1')).toBe('route-1-kanto') // nom anglais de l'infobox
    expect(resolve('Route 19')).toBe('chenal-19') // route maritime
    expect(resolve('Floccesy Town')).toBe('pavonnay')
    expect(resolve('Pokémon Tower')).toBe('tour-radio-de-kanto') // HGSS : la tour est devenue la Tour Radio
    expect(resolve('Route 4')).toBe('route-4-alola') // nom français sans la précision entre parenthèses
    expect(resolve('Relic Castle')).toBeNull() // jamais de lieu inventé
  })
})
