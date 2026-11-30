import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Core } from '../data/schema'
import { gameRules } from './rules'
import { exportShowdown, importShowdown, type Named } from './showdown'

const read = (f: string) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null)
const core: Core | null = read('public/data/core.json')
const moves: Named[] | null = read('public/data/moves.json')
const items: Named[] | null = read('public/data/items.json')

;(core && moves && items ? describe : describe.skip)('Format Showdown', () => {
  const rules = gameRules('scarlet-violet', 9)
  const L = { moves: moves!, items: items! }
  const text = `Chomp (Garchomp) (F) @ Choice Scarf
Ability: Rough Skin
Level: 50
Shiny: Yes
Tera Type: Steel
EVs: 4 HP / 252 Atk / 252 Spe
Jolly Nature
IVs: 0 SpA
- Earthquake
- Dragon Claw
- Stone Edge
- Fire Fang

Raichu-Alola @ Life Orb
Ability: Surge Surfer
- Thunderbolt
- Psychic`

  it('importe tous les champs', () => {
    const { members, warnings } = importShowdown(core!, text, L, rules)
    expect(warnings).toEqual([])
    expect(members).toHaveLength(2)
    const g = members[0]
    expect(g.nickname).toBe('Chomp')
    expect(g.gender).toBe('F')
    expect(g.level).toBe(50)
    expect(g.shiny).toBe(true)
    expect(g.evs).toEqual([4, 252, 0, 0, 0, 252])
    expect(g.ivs[3]).toBe(0)
    expect(g.moves.every((m) => m !== null)).toBe(true)
    expect(core!.pokemon.find((p) => p.id === members[1].pokemonId)!.key).toBe('raichu-alola')
  })

  it('exporte puis réimporte à l’identique', () => {
    const { members } = importShowdown(core!, text, L, rules)
    const out = exportShowdown(core!, members, L, rules)
    expect(out.split('\n')[0]).toBe('Chomp (Garchomp) (F) @ Choice Scarf')
    expect(out).toContain('Jolly Nature')
    expect(out).toContain('IVs: 0 SpA')
    const again = importShowdown(core!, out, L, rules)
    expect(again.members.map(({ uid: _u, ...m }) => m)).toEqual(members.map(({ uid: _u, ...m }) => m))
  })

  it('accepte les noms français', () => {
    const { members, warnings } = importShowdown(core!, 'Carchacrok @ Mouchoir Choix\n- Séisme', L, rules)
    expect(warnings).toEqual([])
    expect(members[0].moves[0]).not.toBeNull()
  })
})
