import { describe, expect, it } from 'vitest'
import { finalStats, gameRules, setTraining } from './rules'

describe('Règles par jeu', () => {
  it('Rouge/Bleu : ni talent, ni objet, ni nature', () => {
    const r = gameRules('red-blue', 1)
    expect([r.abilities, r.items, r.natures]).toEqual([false, false, false])
    expect(r.training).toBe('statexp')
    expect(r.special).toBe(true)
  })
  it("Let's Go : pas de talent ni d'objet, AV", () => {
    const r = gameRules('lets-go-pikachu-lets-go-eevee', 7)
    expect([r.abilities, r.items, r.training]).toEqual([false, false, 'av'])
  })
  it('Écarlate/Violet : Téracristal, pas de Méga', () => {
    const r = gameRules('scarlet-violet', 9)
    expect([r.tera, r.mega, r.gmax]).toEqual([true, false, false])
  })
})

describe('EV', () => {
  const r = gameRules('scarlet-violet', 9)
  it('252 max par stat et 510 au total', () => {
    let evs = [0, 0, 0, 0, 0, 0]
    evs = setTraining(evs, 1, 300, r)
    expect(evs[1]).toBe(252)
    evs = setTraining(evs, 5, 252, r)
    evs = setTraining(evs, 0, 100, r)
    expect(evs[0]).toBe(6)
    expect(evs.reduce((a, b) => a + b, 0)).toBe(510)
  })
})

describe('Stats finales (comparées à Showdown)', () => {
  it('Carchacrok niv. 100, Rigide, 252 Atq / 252 Vit / 4 PV, IV max', () => {
    const r = gameRules('scarlet-violet', 9)
    // Rigide : +Atq, -SpA
    const stats = finalStats({
      base: [108, 130, 95, 80, 85, 102],
      level: 100,
      evs: [4, 252, 0, 0, 0, 252],
      ivs: [31, 31, 31, 31, 31, 31],
      nature: { id: 3, key: 'adamant', n: { fr: 'Rigide', en: 'Adamant' }, up: 1, down: 3 },
      rules: r,
    })
    expect(stats).toEqual([358, 394, 226, 176, 206, 303])
  })
})

describe('Pokémon Champions', () => {
  const r = gameRules('champions', 9)
  it('points de stats, niveau 50, IV imposés, Méga sans Téracristal', () => {
    expect([r.training, r.fixedLevel, r.fixedIvs, r.mega, r.tera]).toEqual(['sp', 50, true, true, false])
  })
  it('66 points au total, 32 par stat', () => {
    let sp = [0, 0, 0, 0, 0, 0]
    sp = setTraining(sp, 1, 40, r)
    expect(sp[1]).toBe(32)
    sp = setTraining(sp, 5, 32, r)
    sp = setTraining(sp, 0, 10, r)
    expect(sp).toEqual([2, 32, 0, 0, 0, 32])
  })
  it('formule du niveau 50 (Showdown, mod champions)', () => {
    // Carchacrok 108/130/95/80/85/102, Rigide (+Atq −SpA), 2 PV / 32 Atq / 32 Vit
    const adamant = { id: 3, up: 1, down: 3 } as never
    const stats = finalStats({ base: [108, 130, 95, 80, 85, 102], level: 50, evs: [2, 32, 0, 0, 0, 32], ivs: [31, 31, 31, 31, 31, 31], nature: adamant, rules: r })
    // PV 108+2+75 ; Atq ⌊(130+32+20)×1,1⌋ ; SpA ⌊(80+20)×0,9⌋ ; Vit 102+32+20
    expect(stats).toEqual([185, 200, 115, 90, 105, 154])
  })
})
