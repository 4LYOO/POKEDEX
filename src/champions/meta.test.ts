import { describe, expect, it } from 'vitest'
import type { MatchRow } from '../db/db'
import { cores, teamTags, tierOf, tournamentCores, type MetaFormat, type MetaTournament } from './meta'
import { spreadLabel } from './sets'
import { matchStats } from './stats'

const fmt = (pokemon: { id: number; usage: number; teammates: [number, number][] }[]): MetaFormat => ({
  key: 'doubles',
  label: 'Double',
  detail: '',
  battles: 0,
  tournaments: [],
  pokemon: pokemon.map((p) => ({ ...p, items: [], abilities: [], moves: [], spreads: [], counters: [] })),
})

describe('Méta Champions', () => {
  it('tiers par taux d’utilisation', () => {
    expect([0.5, 0.2, 0.12, 0.05, 0.03, 0.01].map(tierOf)).toEqual(['S', 'S', 'A', 'B', 'C', 'D'])
  })
  it('cœurs : usage(A) × part de B, paire comptée une fois', () => {
    const f = fmt([
      { id: 1, usage: 0.5, teammates: [[2, 0.6]] },
      { id: 2, usage: 0.4, teammates: [[1, 0.5]] },
    ])
    expect(cores(f)).toEqual([{ a: 1, b: 2, share: 0.3 }])
  })
  it('cœurs de tournoi : fréquence et meilleur classement', () => {
    const team = (placing: number, ids: number[]) => ({ placing, player: '', country: null, record: [0, 0, 0] as [number, number, number], members: ids.map((p) => ({ p, item: null, ability: null, moves: [], nature: null })) })
    const t: MetaTournament = { id: 'x', name: '', date: '', players: 64, format: 'M-C', teams: [team(1, [1, 2, 3]), team(5, [2, 1, 4])] }
    expect(tournamentCores([t])[0]).toEqual({ a: 1, b: 2, count: 2, best: 1 })
  })
  it('étiquettes d’équipe', () => {
    const abilities: Record<number, string> = { 1: 'drizzle', 2: 'intimidate' }
    const moves: Record<number, string> = { 10: 'tailwind', 11: 'fake-out' }
    const tags = teamTags(
      [
        { p: 1, ability: 1, moves: [10], item: 100 },
        { p: 2, ability: 2, moves: [11], item: null },
        { p: 3, ability: 2, moves: [11], item: 101 },
      ],
      { abilityKey: (i) => abilities[i], moveKey: (i) => moves[i], isMegaStone: (i) => i === 101 },
    )
    expect(tags).toEqual(['Pluie', 'Vent Arrière', 'Bluff ×2', 'Intimidation ×2', 'Méga-Évolution'])
  })
  it('libellé de répartition', () => {
    expect(spreadLabel([2, 32, 0, 0, 0, 32])).toBe('32 Atq / 32 Vit / 2 PV')
  })
  it('statistiques personnelles', () => {
    const m = (result: 'win' | 'loss', brought: number[], opponents: number[]): MatchRow => ({ id: Math.random().toString(), date: 0, format: 'doubles', result, teamId: 't', brought, opponents, kind: 'ranked', note: '' })
    const s = matchStats([m('win', [1, 2], [9]), m('win', [1], [9]), m('loss', [2], [8])])
    expect([s.wins, s.losses, s.streak]).toEqual([2, 1, { result: 'win', count: 2 }])
    expect(s.byBrought.find((x) => x.key === 1)).toEqual({ key: 1, wins: 2, total: 2 })
    expect(s.byOpponent[0]).toEqual({ key: 9, wins: 2, total: 2 })
  })
})
