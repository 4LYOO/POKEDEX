import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { MoveData } from '../data/fiche'
import type { Core } from '../data/schema'
import type { Member } from '../team/model'
import { memberFromMeta } from './sets'
import type { Meta } from './meta'
import { partnerReport } from './partners'
import { pokemonName } from './ui'

const read = <T,>(f: string): T | null => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null)
const core = read<Core>('public/data/core.json')
const moves = read<MoveData[]>('public/data/moves.json')
const abilities = read<{ id: number; key: string; n: { fr: string } }[]>('public/data/abilities.json')
const meta = read<Meta>('data/meta/champions.json')
const champions = read<{ regulations: { pokemon: number[] }[] }>('public/data/champions.json')
const cc = read<import('./coupcritique').CoupCritique>('data/meta/coupcritique.json')

;(core && moves && abilities && meta && champions ? describe : describe.skip)('Partenaires suggérés', () => {
  const c = core!
  const f = meta!.formats[0]
  const moveMap = new Map(moves!.map((m) => [m.id, m]))
  const name = (id: number) => pokemonName(c, id)
  const abilityById = new Map(abilities!.map((a) => [a.id, a]))
  const input = (members: Member[]) => ({
    core: c,
    meta: f,
    members,
    format: 'doubles' as const,
    moves: moveMap,
    abilityKey: (id: number) => abilityById.get(id)?.key,
    allowed: new Set(champions!.regulations[0].pokemon),
    names: { pokemon: name, type: (t: number) => String(t), move: (id: number) => moveMap.get(id)?.n.fr ?? '?', ability: (id: number) => abilityById.get(id)?.n.fr ?? '?' },
  })
  const team = (ids: number[]) =>
    ids.map((id) => {
      const e = f.pokemon.find((x) => x.id === id)
      return e ? memberFromMeta(c, e) : ({ uid: String(id), pokemonId: id, mega: null, ability: null, moves: [], item: null } as unknown as Member)
    })

  it('chaque proposition est expliquée, sans doublon d’espèce ni Pokémon de l’équipe', () => {
    const members = team([428, 823, 730, 1000])
    const r = partnerReport(input(members))
    expect(r.partners.length).toBeGreaterThan(8)
    const species = r.partners.map((p) => c.pokemon.find((x) => x.id === p.id)!.sp)
    expect(new Set(species).size).toBe(species.length)
    for (const s of [428, 823, 730, 1000]) expect(species).not.toContain(s)
    for (const p of r.partners) expect(p.reasons.some((x) => x.points > 0 && x.kind !== 'usage')).toBe(true)
    // Scores décroissants
    expect(r.partners.map((p) => p.score)).toEqual([...r.partners.map((p) => p.score)].sort((a, b) => b - a))
  })
  it('Pokémon interdits par le règlement écartés', () => {
    const r = partnerReport({ ...input(team([428])), allowed: new Set([428]) })
    expect(r.partners).toEqual([])
  })
  it('statistiques classées d’un ancien règlement : les tournois du règlement en vigueur priment', () => {
    if (!f.fresh || meta!.sources.smogon.regulation === f.fresh.regulation) return
    const r = partnerReport({ ...input(team([428, 823, 730, 1000])), meta: { ...f, statsRegulation: meta!.sources.smogon.regulation } })
    const ranked = new Set(f.pokemon.map((x) => x.id))
    // Des Pokémon absents des statistiques classées (nouveaux du règlement) peuvent être suggérés
    expect(r.partners.some((p) => !ranked.has(p.id))).toBe(true)
    for (const p of r.partners.filter((x) => !ranked.has(x.id))) expect(p.source).toContain('tournoi')
    // Les phrases tirées des combats classés nomment leur règlement
    for (const p of r.partners) for (const x of p.reasons) if (x.kind === 'synergy') expect(x.text).toContain('règlement')
  })
  it('Coup Critique : équipes publiées associées à l’équipe, équipes proches complètes', () => {
    if (!cc?.teams.length) return
    const t = cc.teams.find((x) => x.format === 'doubles')!
    const r = partnerReport({ ...input(team(t.members.slice(0, 2).map((m) => m.p))), community: cc })
    expect(r.similarCC[0]?.team.id).toBeDefined()
    expect(r.similarCC[0].shared.length + r.similarCC[0].others.length).toBe(r.similarCC[0].team.members.length)
    const withCC = r.partners.filter((p) => p.by.community > 0)
    for (const p of withCC) expect(p.reasons.find((x) => x.kind === 'community')!.text).toContain('Coup Critique')
  })
  it('équipe vide : suggestions d’après la popularité et les rôles', () => {
    const r = partnerReport(input([]))
    expect(r.partners[0].id).toBe(f.pokemon[0].id)
  })
})
