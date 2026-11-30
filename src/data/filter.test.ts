import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { applyFilters, buildEntries, DEFAULT_FILTERS, DEFAULT_SORT, type Filters } from './filter'
import { gameContext } from './games'
import { statsInGen } from './logic'
import type { Core } from './schema'

const file = 'public/data/core.json'
const core: Core | null = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
const run = core ? describe : describe.skip

run('Liste du Pokédex : filtres et tris', () => {
  const c = core!
  const entries = buildEntries(c)
  const type = (key: string) => c.types.find((t) => t.key === key)!.id
  const list = (filters: Partial<Filters>, game = 'all', dlc = true) =>
    applyFilters({
      entries,
      filters: { ...DEFAULT_FILTERS, ...filters },
      sort: DEFAULT_SORT,
      ctx: gameContext(c, game, dlc),
      moveLearners: null,
    })

  it('« Tous les jeux » : toutes les espèces, en ordre national', () => {
    const rows = list({ forms: { mega: false, regional: false, gmax: false, other: false } })
    expect(rows).toHaveLength(1025)
    expect(rows[0].e.s.n.fr).toBe('Bulbizarre')
    expect(rows.map((r) => r.e.s.id)).toEqual([...rows.map((r) => r.e.s.id)].sort((a, b) => a - b))
  })

  it('Écarlate/Violet + Pokédex de Paldea : uniquement ce Pokédex, en ordre régional', () => {
    const paldea = c.pokedexes.find((d) => d.key === 'paldea')!
    const rows = list({ dex: paldea.id, forms: { mega: false, regional: false, gmax: false, other: false } }, 'scarlet-violet')
    const species = new Set(paldea.e!.map(([sp]) => sp))
    expect(rows.every((r) => species.has(r.e.s.id))).toBe(true)
    expect(new Set(rows.map((r) => r.e.s.id)).size).toBe(species.size)
    expect(rows[0].regional).toBe(1)
    expect(rows.map((r) => r.regional)).toEqual([...rows.map((r) => r.regional)].sort((a, b) => a! - b!))
  })

  it('Type Eau « exactement » : monotype Eau uniquement', () => {
    const rows = list({ types: [type('water')], typeMode: 'exact' })
    expect(rows.length).toBeGreaterThan(50)
    expect(rows.every((r) => r.types.length === 1 && r.types[0] === type('water'))).toBe(true)
    const contains = list({ types: [type('water')] })
    expect(contains.length).toBeGreaterThan(rows.length)
  })

  it('Mélofée apparaît en type Fée seulement à partir de la 6e génération', () => {
    const fairyGen9 = list({ types: [type('fairy')] }, 'scarlet-violet')
    expect(fairyGen9.some((r) => r.e.p.key === 'clefairy')).toBe(true)
    const normalGen1 = list({ types: [type('normal')] }, 'red-blue')
    expect(normalGen1.some((r) => r.e.p.key === 'clefairy')).toBe(true)
  })

  it('Plage de stats : Vitesse ≥ 150', () => {
    const rows = list({ stats: { 5: { min: 150 } } })
    expect(rows.length).toBeGreaterThan(0)
    expect(rows.every((r) => r.stats[5] >= 150)).toBe(true)
  })

  it('Recherche en français, en anglais, par numéro et avec une faute', () => {
    expect(list({ query: 'salamèche' })[0].e.s.id).toBe(4)
    expect(list({ query: 'Charmander' })[0].e.s.id).toBe(4)
    expect(list({ query: '25' }).some((r) => r.e.s.id === 25)).toBe(true)
    expect(list({ query: 'salamche' })[0].e.s.id).toBe(4)
  })

  it('Méga-Évolutions : absentes d’Écarlate/Violet, présentes dans X/Y', () => {
    const forms = { mega: true, regional: true, gmax: true, other: true }
    expect(list({ forms }, 'scarlet-violet').some((r) => r.e.p.kind === 'mega')).toBe(false)
    expect(list({ forms }, 'x-y').some((r) => r.e.p.kind === 'mega')).toBe(true)
  })

  it('Stats par génération : Pikachu avait 30 en Déf. avant la 6e', () => {
    const pika = c.pokemon.find((p) => p.key === 'pikachu')!
    expect(statsInGen(pika, 9)[2]).toBe(40)
    expect(statsInGen(pika, 5)[2]).toBe(30)
  })

  it('Suivi : « manquants » exclut les capturés, « favoris » ne garde que les favoris', () => {
    const forms = { mega: false, regional: false, gmax: false, other: false }
    const captures = new Map<number, 'seen' | 'caught' | 'shiny'>([[1, 'caught'], [4, 'seen'], [7, 'shiny']])
    const run = (f: Partial<Filters>) =>
      applyFilters({ entries, filters: { ...DEFAULT_FILTERS, forms, ...f }, sort: DEFAULT_SORT, ctx: gameContext(c, 'red-blue', true), moveLearners: null, personal: { captures, favorites: new Set([25]) } })
    const missing = run({ capture: 'missing' }).map((r) => r.e.s.id)
    expect(missing).not.toContain(1)
    expect(missing).not.toContain(7)
    expect(missing).toContain(4)
    expect(run({ capture: 'caught' }).map((r) => r.e.s.id)).toEqual([1, 7])
    expect(run({ favorites: true }).map((r) => r.e.p.id)).toEqual([25])
  })
})
