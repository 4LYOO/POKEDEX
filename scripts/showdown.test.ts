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

describe('Changements de Champions décrits en français', () => {
  const types = (en: string) => ({ Normal: 'Normal', Grass: 'Plante', Steel: 'Acier' })[en] ?? en
  const base = (body: string) => `\t\tnum: 1,\n${body}`
  it('effet secondaire, type, catégories, stats', async () => {
    const { describeChange } = await import('./showdown')
    expect(describeChange('move', 'ironhead', "\t\tinherit: true,\n\t\tsecondary: {\n\t\t\tchance: 20,\n\t\t\tvolatileStatus: 'flinch',\n\t\t},", base("\t\tsecondary: {\n\t\t\tchance: 30,\n\t\t\tvolatileStatus: 'flinch',\n\t\t},"), types)).toEqual([
      'Effet secondaire : 20 % de chances d’apeurer la cible (au lieu de 30 %)',
    ])
    expect(describeChange('move', 'growth', '\t\tinherit: true,\n\t\ttype: "Grass",', base('\t\ttype: "Normal",'), types)).toEqual(['Type Normal → Plante'])
    expect(describeChange('move', 'dragonclaw', '\t\tinherit: true,\n\t\tflags: { contact: 1, protect: 1, slicing: 1 },', base('\t\tflags: { contact: 1, protect: 1 },'), types)).toEqual(['Devient une attaque tranchante'])
    expect(describeChange('move', 'toxicthread', '\t\tinherit: true,\n\t\tboosts: {\n\t\t\tspe: -2,\n\t\t},', base('\t\tboosts: {\n\t\t\tspe: -1,\n\t\t},'), types)).toEqual([
      'Baisse la Vitesse de la cible de 2 niveaux (au lieu de 1 niveau)',
    ])
    expect(describeChange('move', 'freezedry', '\t\tinherit: true,\n\t\tsecondary: undefined, // no inherit', base("\t\tsecondary: {\n\t\t\tchance: 10,\n\t\t\tstatus: 'frz',\n\t\t},"), types)).toEqual(['Plus d’effet secondaire'])
  })
  it('changement de comportement : note relue, sinon mention générique', async () => {
    const { describeChange } = await import('./showdown')
    expect(describeChange('ability', 'healer', '\t\tinherit: true,\n\t\tonResidual(pokemon) {\n\t\t},', base(''), types)).toEqual([
      '50 % de chances par tour (au lieu de 30 %) de soigner le statut d’un allié adjacent.',
    ])
    expect(describeChange('ability', 'inconnu', '\t\tinherit: true,\n\t\tonStart(pokemon) {\n\t\t},', base(''), types)).toEqual(['Fonctionnement modifié dans Champions.'])
    // Simple réactivation : rien à décrire
    expect(describeChange('move', 'protect', '\t\tinherit: true,\n\t\tisNonstandard: null,', base(''), types)).toEqual([])
  })
})
