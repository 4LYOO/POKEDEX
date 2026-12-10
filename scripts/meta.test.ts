import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { megaResolver, pokemonResolver, teamStats } from './build-meta'

const core = existsSync('public/data/core.json') ? JSON.parse(readFileSync('public/data/core.json', 'utf8')) : null
const items = existsSync('public/data/items.json') ? JSON.parse(readFileSync('public/data/items.json', 'utf8')) : null

;(core && items ? describe : describe.skip)('Méta : noms de Limitless et de Smogon', () => {
  const r = pokemonResolver(core.pokemon, core.species)
  const key = (n: string) => core.pokemon.find((p: { id: number }) => p.id === r(n))?.key
  it('formes femelles et régionales, quelle que soit l’écriture', () => {
    for (const n of ['Indeedee ♀', 'indeedee-f', 'Indeedee-F']) expect(key(n)).toBe('indeedee-female')
    expect(key('Indeedee')).toBe('indeedee-male')
    expect(key('basculegion-f')).toBe('basculegion-female')
    expect(key('Meowstic ♀')).toBe('meowstic-female')
    expect(key('tauros-paldea-blaze')).toBe('tauros-paldea-blaze-breed')
    expect(key('mr-mime')).toBe('mr-mime')
    expect(key('kommo-o')).toBe('kommo-o')
    expect(key('tatsugiri-droopy')).toBe('tatsugiri-droopy')
  })
  it('Méga-Gemme tenue → forme Méga, seulement pour son espèce', () => {
    const mega = megaResolver(core.pokemon, items)
    const item = (k: string) => items.find((i: { key: string }) => i.key === k).id
    const id = (k: string) => core.pokemon.find((p: { key: string }) => p.key === k).id
    expect(mega(id('charizard'), item('charizardite-y'))).toBe(id('charizard-mega-y'))
    expect(mega(id('garchomp'), item('charizardite-y'))).toBeNull()
    expect(mega(id('garchomp'), item('leftovers'))).toBeNull()
  })
  it('statistiques d’équipes : parts par équipe du Pokémon', () => {
    const m = (p: number, item: number | null = null, moves: number[] = []) => ({ p, item, ability: null, moves, nature: null })
    const teams = [
      [m(1, null, [10, 11]), m(2), m(3)],
      [m(1, null, [10]), m(2), m(4)],
      [m(1, null, [12]), m(3), m(4)],
    ]
    const s = teamStats(teams, { mega: () => null })
    const one = s.find((x) => x.id === 1)!
    expect([one.n, one.usage]).toEqual([3, 1])
    expect(one.moves[0]).toEqual([10, 0.667])
    expect(one.teammates.find(([id]) => id === 2)?.[1]).toBe(0.667)
  })
})
