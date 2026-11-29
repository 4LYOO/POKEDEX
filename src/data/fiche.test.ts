import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { attackGroups, moveCategory, calcStat, defenseGroups, describeEvolution, evolutionTree, moveInGame, statRange, type MoveData } from './fiche'
import type { Core } from './schema'

describe('Calcul des stats (comparé à Pokémon Showdown)', () => {
  it('Carchacrok niveau 100 : PV max 420, Vitesse max 333 avec nature favorable', () => {
    expect(calcStat({ base: 108, level: 100, hp: true, gen: 9, iv: 31, ev: 252 })).toBe(420)
    expect(calcStat({ base: 102, level: 100, hp: false, gen: 9, iv: 31, ev: 252, nature: 1.1 })).toBe(333)
  })
  it('Carchacrok niveau 50 : Attaque 182 (31 IV, 252 EV, nature neutre)', () => {
    expect(calcStat({ base: 130, level: 50, hp: false, gen: 9, iv: 31, ev: 252, nature: 1 })).toBe(182)
  })
  it('Munja a toujours 1 PV', () => {
    expect(statRange(1, 0, 100, 9)).toEqual([1, 1])
  })
  it('Formule de la 1re génération : Mewtwo niveau 100, PV max 416', () => {
    expect(calcStat({ base: 106, level: 100, hp: true, gen: 1, iv: 15, ev: 65535 })).toBe(416)
  })
})

describe('Attaques selon le jeu', () => {
  const vgOrder = new Map([[1, 3], [8, 12], [15, 17]])
  const move: MoveData = { id: 1, key: 'x', n: { fr: 'X', en: 'X' }, gen: 1, t: 1, p: 90, a: 100, ch: [{ before: 15, p: 95 }, { before: 8, a: 85 }] }
  it('applique les valeurs d’avant chaque changement', () => {
    expect(moveInGame(move, 20, vgOrder)).toMatchObject({ p: 90, a: 100 })
    expect(moveInGame(move, 13, vgOrder)).toMatchObject({ p: 95, a: 100 })
    expect(moveInGame(move, 3, vgOrder)).toMatchObject({ p: 95, a: 85 })
  })
})

const file = 'public/data/core.json'
const core: Core | null = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null
;(core ? describe : describe.skip)('Fiche sur les données', () => {
  const c = core!
  const type = (k: string) => c.types.find((t) => t.key === k)!.id
  it('Évoli : chaîne à embranchements (8 évolutions)', () => {
    const tree = evolutionTree(c, 133)!
    expect(tree.s.key).toBe('eevee')
    expect(tree.children.length).toBe(8)
  })
  it('Attaque Spectre : sans effet sur Normal, et sur Psy uniquement en Gen 1', () => {
    expect(attackGroups(c, type('ghost'), 1).x0).toEqual(expect.arrayContaining([type('normal'), type('psychic')]))
    expect(attackGroups(c, type('ghost'), 2).x2).toContain(type('psychic'))
    expect(attackGroups(c, type('ghost'), 6).x05).toEqual([type('dark')])
  })
  it('Fée absente des tables avant la 6e génération', () => {
    expect(attackGroups(c, type('dragon'), 5).x0).toEqual([])
    expect(attackGroups(c, type('dragon'), 6).x0).toEqual([type('fairy')])
  })
  it('Défense de Dracaufeu (Feu/Vol) : x4 Roche, immunisé Sol', () => {
    const g = defenseGroups(c, [type('fire'), type('flying')], 9)
    expect(g.x4).toEqual([type('rock')])
    expect(g.x0).toEqual([type('ground')])
  })
  it('Conditions d’évolution lisibles', () => {
    const L = { item: () => 'Pierre Foudre', location: () => undefined, move: () => undefined, type: () => undefined, species: () => undefined, trigger: () => undefined }
    expect(describeEvolution({ trig: 3, item: 83 }, L)).toBe('Utiliser Pierre Foudre')
    expect(describeEvolution({ trig: 1, lvl: 16 }, L)).toBe('Niveau 16')
    expect(describeEvolution({ trig: 1, happy: 160, time: 'night' }, L)).toBe('Montée de niveau avec beaucoup d’amitié (160) la nuit')
  })
})

describe('Catégorie des attaques selon la génération', () => {
  it('avant la 4e génération, dépend du type', () => {
    expect(moveCategory({ c: 2, t: 10 }, 3)).toBe(3) // Poing Feu : spécial en Gen 3
    expect(moveCategory({ c: 3, t: 2 }, 3)).toBe(2) // attaque Combat : physique
    expect(moveCategory({ c: 2, t: 10 }, 4)).toBe(2)
    expect(moveCategory({ c: 1, t: 10 }, 2)).toBe(1)
  })
})
