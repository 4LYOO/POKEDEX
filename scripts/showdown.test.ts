import { describe, expect, it } from 'vitest'
import { entries, learnsets, literal, toId } from './showdown'

const SAMPLE = `export const Moves = {
\tanchorshot: {
\t\tinherit: true,
\t\tbasePower: 90,
\t\tname: "Anchor Shot",
\t\ttags: ["Mythical", "Restricted Legendary"],
\t\tonHit(target) {
\t\t\tthis.heal(1);
\t\t},
\t},
\tbanefulbunker: {
\t\tpp: 5,
\t\tisNonstandard: null,
\t},
};
`

describe('Lecture textuelle des données Showdown', () => {
  it('valeurs littérales simples', () => {
    expect(literal('90,')).toBe(90)
    expect(literal('"Past",')).toBe('Past')
    expect(literal("'par'")).toBe('par')
    expect(literal('null,')).toBe(null)
    expect(literal('["Grass", "Poison"],')).toEqual(['Grass', 'Poison'])
    expect(literal('{ M: 0.5 },')).toBeUndefined()
  })
  it('entrées de premier niveau, sans exécuter le code', () => {
    const list = entries(SAMPLE)
    expect(list.map((e) => e.id)).toEqual(['anchorshot', 'banefulbunker'])
    expect(list[0].fields).toEqual({ inherit: true, basePower: 90, name: 'Anchor Shot', tags: ['Mythical', 'Restricted Legendary'] })
    expect(list[1].fields).toEqual({ pp: 5, isNonstandard: null })
  })
  it('learnsets', () => {
    const text = `export const Learnsets = {\n\tvenusaur: {\n\t\tlearnset: {\n\t\t\tgigadrain: ["9M"],\n\t\t\tsludgebomb: ["9M"],\n\t\t},\n\t},\n};\n`
    expect(learnsets(text).get('venusaur')).toEqual(['gigadrain', 'sludgebomb'])
  })
  it('identifiants', () => {
    expect(toId('Meowstic-F-Mega')).toBe('meowsticfmega')
  })
})
