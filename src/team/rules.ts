import { calcStat } from '../data/fiche'
import type { Nature } from '../data/schema'

/** Ce qui existe dans un jeu (cahier des charges, section 4.6). */
export type GameRules = {
  gen: number
  abilities: boolean
  items: boolean
  natures: boolean
  gender: boolean
  shiny: boolean
  /** Système d'entraînement */
  training: 'ev' | 'statexp' | 'av' | 'effort'
  /** Valeurs individuelles : IV 0-31 ou DV 0-15 (Gén. 1-2) */
  ivMax: number
  tera: boolean
  mega: boolean
  gmax: boolean
  /** Une seule stat Spécial (Gén. 1) */
  special: boolean
}

const TERA = new Set(['scarlet-violet', 'the-teal-mask', 'the-indigo-disk'])
const MEGA = new Set(['x-y', 'omega-ruby-alpha-sapphire', 'sun-moon', 'ultra-sun-ultra-moon', 'lets-go-pikachu-lets-go-eevee', 'legends-za', 'mega-dimension'])
const GMAX = new Set(['sword-shield', 'the-isle-of-armor', 'the-crown-tundra'])

export function gameRules(gameKey: string, gen: number): GameRules {
  const lgpe = gameKey === 'lets-go-pikachu-lets-go-eevee'
  const pla = gameKey === 'legends-arceus'
  const all = gameKey === 'all'
  return {
    gen,
    abilities: gen >= 3 && !lgpe && !pla,
    items: gen >= 2 && !lgpe && !pla,
    natures: gen >= 3,
    gender: gen >= 2,
    shiny: gen >= 2,
    training: gen <= 2 ? 'statexp' : lgpe ? 'av' : pla ? 'effort' : 'ev',
    ivMax: gen <= 2 ? 15 : 31,
    tera: all || TERA.has(gameKey),
    mega: all || MEGA.has(gameKey),
    gmax: all || GMAX.has(gameKey),
    special: gen === 1,
  }
}

export const EV_TOTAL = 510
export const EV_MAX = 252
export const STATEXP_MAX = 65535
export const AV_MAX = 200

/** Bornes de l'entraînement par stat. */
export const trainingMax = (r: GameRules) => (r.training === 'statexp' ? STATEXP_MAX : r.training === 'av' ? AV_MAX : EV_MAX)

/**
 * Fixe une valeur d'EV en respectant 252 par stat et 510 au total (la valeur est réduite si besoin).
 * Hors EV (stat exp, AV), seul le maximum par stat s'applique.
 */
export function setTraining(values: number[], index: number, value: number, r: GameRules): number[] {
  const next = [...values]
  let v = Math.max(0, Math.min(trainingMax(r), Math.round(value)))
  if (r.training === 'ev') {
    const others = values.reduce((a, b, i) => (i === index ? a : a + b), 0)
    v = Math.min(v, EV_TOTAL - others)
  }
  next[index] = v
  return next
}

/** Multiplicateur de nature pour une stat (index 1 à 5). */
export function natureMultiplier(nature: Nature | undefined, index: number) {
  if (!nature || nature.up === nature.down || index === 0) return 1
  if (nature.up === index) return 1.1
  if (nature.down === index) return 0.9
  return 1
}

/**
 * Stats finales d'un membre. Let's Go : AV ajoutés après le calcul (EV à 0).
 * Légendes Arceus : système propre (niveaux d'effort), non calculé ici → null.
 */
export function finalStats(o: {
  base: number[]
  level: number
  evs: number[]
  ivs: number[]
  nature?: Nature
  rules: GameRules
}): number[] | null {
  const { base, level, evs, ivs, nature, rules } = o
  if (rules.training === 'effort') return null
  return base.map((b, i) => {
    const hp = i === 0
    if (rules.training === 'av') {
      const s = calcStat({ base: b, level, hp, gen: rules.gen, iv: ivs[i], ev: 0, nature: natureMultiplier(nature, i) })
      return s + evs[i]
    }
    return calcStat({ base: b, level, hp, gen: rules.gen, iv: ivs[i], ev: evs[i], nature: rules.natures ? natureMultiplier(nature, i) : 1 })
  })
}

/** Préréglages rapides d'EV (index : 0 PV, 1 Atq, 2 Déf, 3 SpA, 4 SpD, 5 Vit). */
export const EV_PRESETS: { label: string; evs: number[] }[] = [
  { label: '252 Atq / 252 Vit / 4 PV', evs: [4, 252, 0, 0, 0, 252] },
  { label: '252 SpA / 252 Vit / 4 PV', evs: [4, 0, 0, 252, 0, 252] },
  { label: '252 PV / 252 Atq / 4 SpD', evs: [252, 252, 0, 0, 4, 0] },
  { label: '252 PV / 252 SpA / 4 SpD', evs: [252, 0, 0, 252, 4, 0] },
  { label: '252 PV / 252 Déf / 4 SpD', evs: [252, 0, 252, 0, 4, 0] },
  { label: '252 PV / 252 SpD / 4 Déf', evs: [252, 0, 4, 0, 252, 0] },
]

export const IV_PRESETS: { label: string; ivs: (max: number) => number[] }[] = [
  { label: 'Tout au maximum', ivs: (m) => [m, m, m, m, m, m] },
  { label: '0 Atq (attaquant spécial)', ivs: (m) => [m, 0, m, m, m, m] },
  { label: '0 Vit (Distorsion)', ivs: (m) => [m, m, m, m, m, 0] },
]
