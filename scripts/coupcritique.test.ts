import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { jsonAfter, memberOf, nextPayload } from './build-coupcritique'
import { nameIndex, pokemonResolver } from './build-meta'

describe('Coup Critique : lecture des pages', () => {
  it('charge utile Next.js et objet JSON équilibré (accolades dans les chaînes)', () => {
    const html = `<script>self.__next_f.push([1,"{\\"a\\":1,\\"team\\":{\\"id\\":7,\\"name\\":\\"x } [\\\\\\"y\\\\\\"]\\",\\"tags\\":[{\\"name\\":\\"HO\\"}]}"])</script>`
    const payload = nextPayload(html)
    expect(jsonAfter(payload, '"team":')).toEqual({ id: 7, name: 'x } ["y"]', tags: [{ name: 'HO' }] })
    expect(jsonAfter(payload, '{"id":7')).toEqual({ id: 7, name: 'x } ["y"]', tags: [{ name: 'HO' }] })
    expect(jsonAfter(payload, '"absent":')).toBeUndefined()
  })
})

const read = (f: string) => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : null)
const core = read('public/data/core.json')
;(core ? describe : describe.skip)('Coup Critique : sets', () => {
  it('Pokémon (Méga comprise), objets, attaques et points de stats reconnus', () => {
    const r = {
      pokemon: pokemonResolver(core.pokemon, core.species),
      item: nameIndex(read('public/data/items.json')),
      ability: nameIndex(read('public/data/abilities.json')),
      move: nameIndex(read('public/data/moves.json')),
      nature: nameIndex(core.natures),
      unknown: new Set<string>(),
    }
    const n = (name: string) => ({ id: 0, name })
    const m = memberOf(
      {
        pokemon: n('Lopunny-Mega'),
        item: n('Lopunnite'),
        ability: n('Limber'),
        nature: n('Adamant'),
        move_1: n('Fake Out'),
        move_2: n('Triple Axel'),
        move_3: n('Close Combat'),
        move_4: null,
        hp_ev: 16,
        atk_ev: 28,
        def_ev: null,
        spa_ev: null,
        spd_ev: null,
        spe_ev: 22,
      },
      r,
    )!
    expect(core.pokemon.find((p: { id: number }) => p.id === m.p).key).toBe('lopunny-mega')
    expect(m.moves).toHaveLength(3)
    expect(m.sp).toEqual([16, 28, 0, 0, 0, 22])
    expect(r.unknown.size).toBe(0)
    // Formes sans variété distincte
    expect(r.pokemon('Sinistcha-Masterpiece')).toBe(r.pokemon('Sinistcha'))
  })
})
