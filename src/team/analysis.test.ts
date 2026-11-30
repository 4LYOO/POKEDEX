import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Core } from '../data/schema'
import { defenseTable, memberMultiplier, offensiveCoverage, suggestions } from './analysis'
import { uid, type Member } from './model'
import { gameRules } from './rules'

const file = 'public/data/core.json'
const core: Core | null = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null

const member = (pokemonId: number, patch: Partial<Member> = {}): Member => ({
  uid: uid(), pokemonId, nickname: '', level: 50, gender: 'M', shiny: false, ability: null, item: null, nature: null,
  evs: [0, 0, 0, 0, 0, 0], ivs: [31, 31, 31, 31, 31, 31], moves: [null, null, null, null], tera: null, mega: null, gmax: false, ...patch,
})

;(core ? describe : describe.skip)('Analyse d’équipe', () => {
  const c = core!
  const rules = gameRules('scarlet-violet', 9)
  const id = (key: string) => c.pokemon.find((p) => p.key === key)!.id
  const type = (key: string) => c.types.find((t) => t.key === key)!.id

  it('Faiblesse partagée : trois Pokémon Dragon/… faibles à Glace', () => {
    const team = [member(id('garchomp')), member(id('dragonite')), member(id('salamence'))]
    const ice = defenseTable(c, team, rules).find((d) => d.attack === type('ice'))!
    expect(ice.weak).toBe(3)
    expect(ice.shared).toBe(true)
  })

  it('Lévitation rend immunisé contre Sol', () => {
    const gengarLevitate = member(id('bronzong'), { ability: 26 })
    expect(memberMultiplier(c, gengarLevitate, type('ground'), rules)).toEqual({ value: 0, byAbility: true })
  })

  it('Couverture : Séisme touche Feu, Électrik, Poison, Roche et Acier', () => {
    const moves = new Map([[89, { id: 89, key: 'earthquake', n: { fr: 'Séisme', en: 'Earthquake' }, gen: 1, t: 5, c: 2, p: 100 }]])
    const cov = offensiveCoverage(c, [member(id('garchomp'), { moves: [89, null, null, null] })], moves, rules, Infinity)
    const covered = cov.filter((x) => x.best > 1).map((x) => x.defense).sort((a, b) => a - b)
    expect(covered).toEqual([type('poison'), type('rock'), type('steel'), type('fire'), type('electric')].sort((a, b) => a - b))
  })

  it('Suggestions : un Pokémon qui résiste à Glace est proposé, avec la raison', () => {
    const team = [member(id('garchomp')), member(id('dragonite')), member(id('salamence'))]
    const def = defenseTable(c, team, rules)
    const sugg = suggestions(c, c.pokemon.filter((p) => p.def), def, [], rules, (t) => c.types.find((x) => x.id === t)!.n.fr)
    expect(sugg.length).toBeGreaterThan(0)
    expect(sugg[0].reasons.join(' ')).toMatch(/Glace/)
  })
})
