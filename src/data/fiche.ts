import type { Core, Names, Species } from './schema'
import { chartForGen, effectiveness } from './logic'

// ---------------------------------------------------------------- Statistiques

/**
 * Stat finale. Gen 3+ : IV 0-31, EV 0-252, nature 0.9 / 1 / 1.1.
 * Gen 1-2 : DV 0-15 et « stat exp » 0-65535, pas de nature.
 */
export function calcStat(o: { base: number; level: number; hp: boolean; gen: number; iv: number; ev: number; nature?: number }): number {
  const { base, level: L, hp, gen } = o
  if (hp && base === 1) return 1 // Munja
  if (gen <= 2) {
    const e = Math.floor(Math.ceil(Math.sqrt(o.ev)) / 4)
    const core = Math.floor((((base + o.iv) * 2 + e) * L) / 100)
    return hp ? core + L + 10 : core + 5
  }
  const core = Math.floor(((2 * base + o.iv + Math.floor(o.ev / 4)) * L) / 100)
  return hp ? core + L + 10 : Math.floor((core + 5) * (o.nature ?? 1))
}

/** Stats minimale et maximale à un niveau donné (nature défavorable / favorable, IV et EV extrêmes). */
export function statRange(base: number, index: number, level: number, gen: number): [number, number] {
  const hp = index === 0
  const old = gen <= 2
  const min = calcStat({ base, level, hp, gen, iv: 0, ev: 0, nature: hp ? 1 : 0.9 })
  const max = calcStat({ base, level, hp, gen, iv: old ? 15 : 31, ev: old ? 65535 : 252, nature: hp ? 1 : 1.1 })
  return [min, max]
}

// ---------------------------------------------------------------- Défense

export type DefenseGroups = { x4: number[]; x2: number[]; x1: number[]; x05: number[]; x025: number[]; x0: number[] }

/** Multiplicateurs reçus par une combinaison de types, selon la table de la génération. */
export function defenseGroups(core: Pick<Core, 'typeCharts'>, types: number[], gen: number): DefenseGroups {
  const chart = chartForGen(core, gen)
  const g: DefenseGroups = { x4: [], x2: [], x1: [], x05: [], x025: [], x0: [] }
  for (const atk of chart.types) {
    const m = effectiveness(chart, atk, types)
    if (m === 0) g.x0.push(atk)
    else if (m >= 4) g.x4.push(atk)
    else if (m >= 2) g.x2.push(atk)
    else if (m <= 0.25) g.x025.push(atk)
    else if (m < 1) g.x05.push(atk)
    else g.x1.push(atk)
  }
  return g
}

// ---------------------------------------------------------------- Attaques selon le jeu

export type MoveData = {
  id: number
  key: string
  n: Names
  gen: number
  t: number
  c?: number
  p?: number
  a?: number
  pp?: number
  pr?: number
  tg?: number
  d?: string
  dLang?: 'en'
  e?: string
  ch?: { before: number; t?: number; p?: number; pp?: number; a?: number; pr?: number }[]
}

/**
 * Valeurs d'une attaque telles qu'elles étaient dans un jeu.
 * L'historique donne les valeurs en vigueur AVANT chaque groupe de versions : on applique,
 * du plus récent au plus ancien, les changements postérieurs au jeu.
 */
export function moveInGame(move: MoveData, gameOrder: number, vgOrder: Map<number, number>): MoveData {
  if (!move.ch?.length || !Number.isFinite(gameOrder)) return move
  const later = move.ch
    .filter((c) => (vgOrder.get(c.before) ?? 0) > gameOrder)
    .sort((a, b) => (vgOrder.get(b.before) ?? 0) - (vgOrder.get(a.before) ?? 0))
  if (!later.length) return move
  const out = { ...move }
  for (const c of later) {
    if (c.t !== undefined) out.t = c.t
    if (c.p !== undefined) out.p = c.p
    if (c.pp !== undefined) out.pp = c.pp
    if (c.a !== undefined) out.a = c.a
    if (c.pr !== undefined) out.pr = c.pr
  }
  return out
}

// ---------------------------------------------------------------- Évolutions

export type EvoNode = { s: Species; children: EvoNode[] }

/** Arbre complet de la lignée (embranchements compris). */
export function evolutionTree(core: Core, speciesId: number): EvoNode | null {
  const s = core.species.find((x) => x.id === speciesId)
  if (!s?.chain) return null
  const members = core.species.filter((x) => x.chain === s.chain)
  const build = (node: Species): EvoNode => ({
    s: node,
    children: members.filter((m) => m.from === node.id).sort((a, b) => a.order - b.order).map(build),
  })
  const root = members.find((m) => !m.from || !members.some((x) => x.id === m.from)) ?? s
  return build(root)
}

export type EvoDetail = Record<string, number | string | boolean | undefined>
export type EvoLookups = {
  item: (id: number) => string | undefined
  location: (id: number) => string | undefined
  move: (id: number) => string | undefined
  type: (id: number) => string | undefined
  species: (id: number) => string | undefined
  trigger: (id: number) => string | undefined
}

const TIME: Record<string, string> = { day: 'le jour', night: 'la nuit', dusk: 'au crépuscule', 'full-moon': 'à la pleine lune' }

/** Condition d'évolution en français lisible. Rien n'est ajouté au-delà des données. */
export function describeEvolution(d: EvoDetail, L: EvoLookups): string {
  const parts: string[] = []
  const num = (k: string) => (typeof d[k] === 'number' ? (d[k] as number) : undefined)
  const trig = num('trig')
  switch (trig) {
    case 1:
      parts.push(num('lvl') ? `Niveau ${num('lvl')}` : 'Montée de niveau')
      break
    case 2:
      parts.push('Échange')
      break
    case 3:
      parts.push(num('item') ? `Utiliser ${L.item(num('item')!) ?? 'un objet'}` : 'Utiliser un objet')
      break
    case 4:
      parts.push('Place libre dans l’équipe et Poké Ball dans le Sac')
      break
    default:
      if (trig) parts.push(L.trigger(trig) ?? 'Condition particulière')
      if (num('lvl')) parts.push(`niveau ${num('lvl')}`)
  }
  if (num('held')) parts.push(`en tenant ${L.item(num('held')!) ?? 'un objet'}`)
  if (num('trade')) parts.push(`contre ${L.species(num('trade')!) ?? 'un Pokémon précis'}`)
  if (num('happy')) parts.push(`avec beaucoup d’amitié (${num('happy')})`)
  if (num('affection')) parts.push(`avec ${num('affection')} cœurs d’affection`)
  if (num('beauty')) parts.push(`avec une Beauté de ${num('beauty')}`)
  if (typeof d.time === 'string' && TIME[d.time]) parts.push(TIME[d.time])
  if (num('gender') === 1) parts.push('(femelle)')
  if (num('gender') === 2) parts.push('(mâle)')
  if (num('loc')) parts.push(`à ${L.location(num('loc')!) ?? 'un lieu précis'}`)
  if (num('move')) parts.push(`en connaissant ${L.move(num('move')!) ?? 'une attaque précise'}`)
  if (num('moveType')) parts.push(`en connaissant une attaque de type ${L.type(num('moveType')!) ?? '?'}`)
  if (num('usedMove')) parts.push(`après avoir utilisé ${L.move(num('usedMove')!) ?? 'une attaque'}${num('moveCount') ? ` ${num('moveCount')} fois` : ''}`)
  if (d.rel === 1) parts.push('si Attaque > Défense')
  if (d.rel === -1) parts.push('si Attaque < Défense')
  if (d.rel === 0) parts.push('si Attaque = Défense')
  if (num('party')) parts.push(`avec ${L.species(num('party')!) ?? 'un Pokémon précis'} dans l’équipe`)
  if (num('partyType')) parts.push(`avec un Pokémon de type ${L.type(num('partyType')!) ?? '?'} dans l’équipe`)
  if (d.rain) parts.push('sous la pluie')
  if (d.upside) parts.push('console tenue à l’envers')
  if (d.multi) parts.push('en jeu multijoueur')
  if (d.rock) parts.push('près d’un rocher particulier')
  if (num('steps')) parts.push(`après ${num('steps')} pas`)
  if (num('damage')) parts.push(`après avoir perdu ${num('damage')} PV`)
  if (num('chance')) parts.push(`(${num('chance')} % de chances)`)
  return parts.join(' ')
}

/** Avant la 4e génération, la catégorie dépend du type : ces types sont spéciaux, les autres physiques. */
const SPECIAL_TYPES_GEN3 = new Set([10, 11, 12, 13, 14, 15, 16, 17]) // Feu, Eau, Plante, Électrik, Psy, Glace, Dragon, Ténèbres

/** Catégorie d'une attaque dans une génération (1 statut, 2 physique, 3 spéciale). */
export function moveCategory(move: Pick<MoveData, 'c' | 't'>, gen: number): number | undefined {
  if (move.c === 1 || gen >= 4 || move.c === undefined) return move.c
  return SPECIAL_TYPES_GEN3.has(move.t) ? 3 : 2
}

/** Stats affichées : en 1re génération, une seule stat Spécial remplace Atq. Spé. et Déf. Spé. */
export function displayedStats(stats: number[], gen: number, special?: number): { label: string; short: string; value: number; index: number }[] {
  const L = ['PV', 'Attaque', 'Défense', 'Atq. Spé.', 'Déf. Spé.', 'Vitesse']
  const S = ['PV', 'Atq', 'Déf', 'SpA', 'SpD', 'Vit']
  if (gen === 1)
    return [
      { label: 'PV', short: 'PV', value: stats[0], index: 0 },
      { label: 'Attaque', short: 'Atq', value: stats[1], index: 1 },
      { label: 'Défense', short: 'Déf', value: stats[2], index: 2 },
      { label: 'Spécial', short: 'Spé', value: special ?? stats[3], index: 3 },
      { label: 'Vitesse', short: 'Vit', value: stats[5], index: 5 },
    ]
  return stats.map((value, index) => ({ label: L[index], short: S[index], value, index }))
}

export type AttackGroups = { x2: number[]; x1: number[]; x05: number[]; x0: number[] }

/** Efficacité d'un type d'attaque contre chaque type (simple), selon la table de la génération. */
export function attackGroups(core: Pick<Core, 'typeCharts'>, attack: number, gen: number): AttackGroups {
  const chart = chartForGen(core, gen)
  const g: AttackGroups = { x2: [], x1: [], x05: [], x0: [] }
  for (const def of chart.types) {
    const m = effectiveness(chart, attack, [def])
    if (m === 0) g.x0.push(def)
    else if (m > 1) g.x2.push(def)
    else if (m < 1) g.x05.push(def)
    else g.x1.push(def)
  }
  return g
}

/** Talents d'une variété dans une génération : [id, caché]. Pas de talent caché avant la Gén. 5. */
export function abilitiesInGen(p: { a: ([number] | [number, 1])[]; ap?: { until: number; a: [number, number, number][] }[] }, gen: number): [number, boolean][] {
  const past = p.ap?.filter((x) => x.until >= gen).sort((a, b) => a.until - b.until)[0]
  let list: [number, boolean][] = p.a.map(([id, hidden]) => [id, !!hidden])
  if (past) {
    const bySlot = new Map(p.a.map(([id, hidden], i) => [hidden ? 3 : i + 1, [id, !!hidden] as [number, boolean]]))
    for (const [id, hidden, slot] of past.a) {
      if (id) bySlot.set(slot, [id, !!hidden])
      else bySlot.delete(slot)
    }
    list = [...bySlot.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v)
  }
  return gen < 5 ? list.filter(([, hidden]) => !hidden) : list
}
