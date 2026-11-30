import { moveCategory, moveInGame, type MoveData } from '../data/fiche'
import { chartForGen, effectiveness, statsInGen, typesInGen } from '../data/logic'
import type { Core, Pokemon } from '../data/schema'
import type { Member } from './model'
import { finalStats, type GameRules } from './rules'

// ---------------------------------------------------------------- Talents qui changent les dégâts reçus

/** Talents d'immunité : talent → type annulé (avec génération d'apparition de l'effet). */
const ABILITY_IMMUNITY: Record<number, { type: number; from?: number }> = {
  10: { type: 13 }, // Absorb Volt
  11: { type: 11 }, // Absorb Eau
  18: { type: 10 }, // Torche
  26: { type: 5 }, // Lévitation
  31: { type: 13, from: 5 }, // Paratonnerre
  78: { type: 13 }, // Motorisé
  87: { type: 11 }, // Peau Sèche
  114: { type: 11, from: 5 }, // Lavabo
  157: { type: 12 }, // Herbivore
  273: { type: 10 }, // Corps Cuit
  297: { type: 5 }, // Geophage
}
/** Isograisse : dégâts Feu et Glace divisés par deux. */
const THICK_FAT = 47

/** Variété utilisée en combat (Méga si activée). */
export function battleForm(core: Core, m: Member): Pokemon {
  return core.pokemon.find((p) => p.id === (m.mega ?? m.pokemonId)) ?? core.pokemon.find((p) => p.id === m.pokemonId)!
}

/** Multiplicateur reçu par un membre, talent compris (quand le jeu a des talents). */
export function memberMultiplier(core: Core, m: Member, attack: number, rules: GameRules): { value: number; byAbility: boolean } {
  const chart = chartForGen(core, rules.gen)
  const types = typesInGen(battleForm(core, m), rules.gen)
  let value = effectiveness(chart, attack, types)
  let byAbility = false
  if (rules.abilities && m.ability !== null) {
    const imm = ABILITY_IMMUNITY[m.ability]
    if (imm && imm.type === attack && rules.gen >= (imm.from ?? 3) && value !== 0) {
      value = 0
      byAbility = true
    } else if (m.ability === THICK_FAT && (attack === 10 || attack === 15)) {
      value /= 2
      byAbility = true
    }
  }
  return { value, byAbility }
}

// ---------------------------------------------------------------- Défense

export type DefenseLine = {
  attack: number
  weak: number
  resist: number
  immune: number
  /** Membres concernés : uid → multiplicateur */
  detail: { uid: string; value: number; byAbility: boolean }[]
  /** Faiblesse partagée : au moins 2 membres faibles et plus de faibles que de résistants */
  shared: boolean
}

export function defenseTable(core: Core, members: Member[], rules: GameRules): DefenseLine[] {
  const chart = chartForGen(core, rules.gen)
  return chart.types.map((attack) => {
    const detail = members.map((m) => ({ uid: m.uid, ...memberMultiplier(core, m, attack, rules) }))
    const weak = detail.filter((d) => d.value > 1).length
    const immune = detail.filter((d) => d.value === 0).length
    const resist = detail.filter((d) => d.value > 0 && d.value < 1).length
    return { attack, weak, resist, immune, detail, shared: weak >= 2 && weak > resist + immune }
  })
}

// ---------------------------------------------------------------- Couverture offensive

export type CoverageLine = {
  defense: number
  best: number
  /** Attaques qui touchent en super efficace : [uid, idAttaque] */
  hitters: [string, number][]
}

/** Types touchés en super efficace par au moins une attaque offensive de l'équipe (types du jeu). */
export function offensiveCoverage(core: Core, members: Member[], moves: Map<number, MoveData>, rules: GameRules, gameOrder: number): CoverageLine[] {
  const chart = chartForGen(core, rules.gen)
  const vgOrder = new Map(core.games.map((g) => [g.id, g.order]))
  const attacks: { uid: string; id: number; type: number }[] = []
  for (const m of members)
    for (const id of m.moves) {
      const raw = id !== null ? moves.get(id) : undefined
      if (!raw) continue
      const mv = moveInGame(raw, gameOrder, vgOrder)
      if (moveCategory(mv, rules.gen) === 1 || !mv.p) continue
      attacks.push({ uid: m.uid, id: mv.id, type: mv.t })
    }
  return chart.types.map((defense) => {
    let best = attacks.length ? 0 : 1
    const hitters: [string, number][] = []
    for (const a of attacks) {
      const v = effectiveness(chart, a.type, [defense])
      best = Math.max(best, v)
      if (v > 1) hitters.push([a.uid, a.id])
    }
    return { defense, best, hitters }
  })
}

// ---------------------------------------------------------------- Équilibre

export type Balance = {
  categories: { physical: number; special: number; status: number; unknown: number }
  /** Moyenne des stats de base (6 valeurs) */
  average: number[]
  /** Classement par vitesse (stat finale si calculable, sinon base) */
  speed: { uid: string; value: number; final: boolean }[]
}

export function teamBalance(core: Core, members: Member[], moves: Map<number, MoveData>, rules: GameRules): Balance {
  const categories = { physical: 0, special: 0, status: 0, unknown: 0 }
  for (const m of members)
    for (const id of m.moves) {
      if (id === null) continue
      const mv = moves.get(id)
      const c = mv ? moveCategory(mv, rules.gen) : undefined
      if (c === 2) categories.physical++
      else if (c === 3) categories.special++
      else if (c === 1) categories.status++
      else categories.unknown++
    }
  const bases = members.map((m) => statsInGen(battleForm(core, m), rules.gen))
  const average = [0, 1, 2, 3, 4, 5].map((i) => (bases.length ? Math.round(bases.reduce((a, b) => a + b[i], 0) / bases.length) : 0))
  const speed = members
    .map((m, k) => {
      const nature = core.natures.find((n) => n.id === m.nature)
      const stats = finalStats({ base: bases[k], level: m.level, evs: m.evs, ivs: m.ivs, nature, rules })
      return { uid: m.uid, value: stats ? stats[5] : bases[k][5], final: !!stats }
    })
    .sort((a, b) => b.value - a.value)
  return { categories, average, speed }
}

// ---------------------------------------------------------------- Suggestions

export type Suggestion = { pokemonId: number; score: number; reasons: string[] }

/**
 * Pokémon qui compensent les faiblesses partagées (types seuls, de façon transparente) :
 * +3 immunité, +2 résistance ×¼, +1,5 résistance ×½ à une faiblesse partagée ;
 * +0,5 par type non couvert touché en super efficace par ses propres types (STAB) ;
 * −1 par faiblesse partagée qu'il aggrave.
 */
export function suggestions(
  core: Core,
  candidates: Pokemon[],
  defense: DefenseLine[],
  coverage: CoverageLine[],
  rules: GameRules,
  typeName: (id: number) => string,
  limit = 8,
): Suggestion[] {
  const chart = chartForGen(core, rules.gen)
  const shared = defense.filter((d) => d.shared)
  const uncovered = coverage.filter((c) => c.best <= 1).map((c) => c.defense)
  if (!shared.length && !uncovered.length) return []
  const out: Suggestion[] = []
  for (const p of candidates) {
    const types = typesInGen(p, rules.gen)
    let score = 0
    const imm: number[] = []
    const res: number[] = []
    const worse: number[] = []
    for (const d of shared) {
      const v = effectiveness(chart, d.attack, types)
      if (v === 0) {
        score += 3
        imm.push(d.attack)
      } else if (v <= 0.25) {
        score += 2
        res.push(d.attack)
      } else if (v < 1) {
        score += 1.5
        res.push(d.attack)
      } else if (v > 1) {
        score -= 1
        worse.push(d.attack)
      }
    }
    const stab = uncovered.filter((def) => types.some((t) => effectiveness(chart, t, [def]) > 1))
    score += stab.length * 0.5
    if (score <= 0 || (!imm.length && !res.length && !stab.length)) continue
    const reasons: string[] = []
    const list = (ids: number[]) => ids.map(typeName).join(', ')
    if (imm.length) reasons.push(`Immunisé contre ${list(imm)}`)
    if (res.length) reasons.push(`Résiste à ${list(res)}`)
    if (stab.length) reasons.push(`Ses types touchent ${list(stab)} (non couverts)`)
    if (worse.length) reasons.push(`Mais faible à ${list(worse)}`)
    out.push({ pokemonId: p.id, score, reasons })
  }
  const total = (id: number) => core.pokemon.find((p) => p.id === id)!.s.reduce((a, b) => a + b, 0)
  return out.sort((a, b) => b.score - a.score || total(b.pokemonId) - total(a.pokemonId)).slice(0, limit)
}
