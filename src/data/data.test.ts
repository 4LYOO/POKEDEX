import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Core } from './schema'
import { chartForGen, effectiveness, typesInGen } from './logic'

// Ces tests vérifient les données générées (npm run data:json) contre le cahier des charges.
const file = 'public/data/core.json'
const core: Core | null = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
const run = core ? describe : describe.skip

run('Données PokéAPI', () => {
  const c = core!
  const type = (key: string) => c.types.find((t) => t.key === key)!.id
  const pokemon = (key: string) => c.pokemon.find((p) => p.key === key)!

  it('Mélofée est Normal en Rouge/Bleu et Fée en Écarlate/Violet', () => {
    expect(typesInGen(pokemon('clefairy'), 1)).toEqual([type('normal')])
    expect(typesInGen(pokemon('clefairy'), 9)).toEqual([type('fairy')])
  })

  it("Magnéti n'est pas Acier en 1re génération", () => {
    expect(typesInGen(pokemon('magnemite'), 1)).toEqual([type('electric')])
    expect(typesInGen(pokemon('magnemite'), 2)).toContain(type('steel'))
  })

  it('Spectre contre Psy : x0 en Gen 1, x2 ensuite', () => {
    expect(effectiveness(chartForGen(c, 1), type('ghost'), [type('psychic')])).toBe(0)
    expect(effectiveness(chartForGen(c, 2), type('ghost'), [type('psychic')])).toBe(2)
    expect(effectiveness(chartForGen(c, 9), type('ghost'), [type('psychic')])).toBe(2)
  })

  it("Les tables d'efficacité ont le bon nombre de types", () => {
    expect(chartForGen(c, 1).types).toHaveLength(15)
    expect(chartForGen(c, 3).types).toHaveLength(17)
    expect(chartForGen(c, 9).types).toHaveLength(18)
  })

  it('Le Pokédex de Paldea est dans l’ordre régional et rattaché à Écarlate/Violet', () => {
    const sv = c.games.find((g) => g.key === 'scarlet-violet')!
    const paldea = c.pokedexes.find((d) => d.key === 'paldea')!
    expect(sv.dexes).toContain(paldea.id)
    const numbers = paldea.e!.map(([, n]) => n)
    expect(numbers).toEqual([...numbers].sort((a, b) => a - b))
    expect(c.species.find((s) => s.id === paldea.e![0][0])!.n.fr).toBe('Poussacha')
  })

  it('Les noms sont en français avec l’anglais en secondaire', () => {
    const pika = c.species.find((s) => s.key === 'pikachu')!
    expect(pika.g).toEqual({ fr: 'Pokémon Souris', en: 'Mouse Pokémon' })
    expect(pokemon('charizard-mega-x').n).toEqual({ fr: 'Méga-Dracaufeu X', en: 'Mega Charizard X' })
  })

  it('Toutes les espèces et formes sont présentes', () => {
    expect(c.species).toHaveLength(1025)
    expect(c.pokemon.filter((p) => p.kind === 'mega').length).toBeGreaterThan(90)
  })
})
