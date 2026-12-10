import { describe, expect, it } from 'vitest'
import { metaView, type Meta, type MetaPokemon } from './meta'
import { ccSpreads, withCCSpreads, type CoupCritique } from './coupcritique'

const mon = (id: number, usage: number, extra: Partial<MetaPokemon> = {}): MetaPokemon => ({
  id, usage, items: [], abilities: [], moves: [], spreads: [], teammates: [], counters: [], ...extra,
})
const meta = (smogonReg: string, freshReg: string): Meta => ({
  updatedAt: '2026-12-10',
  sources: { smogon: { month: '2026-11', cutoff: 1760, regulation: smogonReg }, limitless: { days: 45, minPlayers: 48, regulation: freshReg, since: '2026-12-02' } },
  formats: [
    {
      key: 'doubles', label: 'Double', detail: '', battles: 1000, tournaments: [],
      pokemon: [mon(1, 0.5, { counters: [[9, 0.6]] })],
      fresh: { regulation: freshReg, tournaments: 3, teams: 40, pokemon: [{ ...mon(2, 0.2), n: 8 }, { ...mon(3, 0.6), n: 24 }] },
    },
  ],
})

describe('metaView', () => {
  it('prend les tournois du règlement en vigueur quand Smogon est en retard', () => {
    const v = metaView(meta('M-C', 'M-D'), 'doubles')!
    expect(v.fromTournaments).toBe(true)
    expect(v.regulation).toBe('M-D')
    expect(v.f.pokemon.map((p) => p.id)).toEqual([3, 2]) // triés par usage
    expect(v.ladder?.pokemon[0].counters).toEqual([[9, 0.6]])
  })
  it('garde les combats classés quand ils sont à jour', () => {
    const v = metaView(meta('M-D', 'M-D'), 'doubles')!
    expect(v.fromTournaments).toBe(false)
    expect(v.f.pokemon[0].id).toBe(1)
    expect(v.ladder).toBeUndefined()
  })
  it('format absent', () => expect(metaView(meta('M-C', 'M-D'), 'singles')).toBeUndefined())
})

describe('répartitions Coup Critique', () => {
  const m = (sp: number[], nature = 10) => ({ p: 5, item: null, ability: null, nature, moves: [], sp })
  const cc: CoupCritique = {
    updatedAt: '', regulation: 'M-D', sets: [],
    teams: [
      { id: 1, name: 'a', author: 'x', date: '2026-12-05', format: 'doubles', regulation: 'M-D', tags: [], certified: false, favorites: 0, members: [m([32, 0, 0, 0, 2, 32])] },
      { id: 2, name: 'b', author: 'y', date: '2026-12-06', format: 'doubles', regulation: 'M-D', tags: [], certified: false, favorites: 0, members: [m([32, 0, 0, 0, 2, 32]), m([0, 0, 0, 0, 0, 0])] },
      { id: 3, name: 'c', author: 'z', date: '2026-12-07', format: 'doubles', regulation: 'M-D', tags: [], certified: false, favorites: 0, members: [m([2, 32, 0, 0, 0, 32], 3)] },
    ],
  }
  it('compte les répartitions (sans points ignorées)', () => {
    expect(ccSpreads(cc, 5, 'doubles')).toEqual([
      [10, [32, 0, 0, 0, 2, 32], 2 / 3],
      [3, [2, 32, 0, 0, 0, 32], 1 / 3],
    ])
    expect(ccSpreads(cc, 5, 'singles')).toEqual([])
  })
  it('complète une entrée de tournoi sans répartition', () => {
    const e = withCCSpreads(mon(5, 0.3), cc, 'doubles')
    expect(e.spreadSource).toBe('cc')
    expect(e.spreads[0][0]).toBe(10)
    const known = withCCSpreads(mon(5, 0.3, { spreads: [[1, [0, 0, 0, 0, 0, 0], 1]] }), cc, 'doubles')
    expect(known.spreadSource).toBe('meta')
    expect(withCCSpreads(mon(6, 0.1), cc, 'doubles').spreadSource).toBeNull()
  })
})
