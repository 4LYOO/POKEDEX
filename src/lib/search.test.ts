import { describe, expect, it } from 'vitest'
import { distance, textMatches } from './search'

describe('recherche tolérante', () => {
  it('calcule la distance avec transposition', () => {
    expect(distance('pikachu', 'pikachu', 2)).toBe(0)
    expect(distance('pikahcu', 'pikachu', 2)).toBe(1)
    expect(distance('pikchu', 'pikachu', 2)).toBe(1)
  })
  it('accepte une faute légère', () => {
    expect(textMatches(['salameche', 'charmander'], 'salamche', true)).toBe(true)
    expect(textMatches(['dracaufeu', 'charizard'], 'dracofeu', true)).toBe(true)
    expect(textMatches(['bulbizarre'], 'xyz', true)).toBe(false)
  })
  it('ne tolère pas de faute sur une saisie très courte', () => {
    expect(textMatches(['abo'], 'abx', true)).toBe(false)
  })
})
