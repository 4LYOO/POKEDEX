import { normalize, textMatches } from '../lib/search'
import type { GameContext } from './games'
import { statsInGen, typesInGen } from './logic'
import type { Core, Names, Pokemon, Species } from './schema'

// ---------------------------------------------------------------- Entrées

export type Stage = 'base' | 'middle' | 'final' | 'single'
export type Status = 'legendary' | 'mythical' | 'ultraBeast' | 'paradox' | 'starter' | 'baby' | 'regular'
export type FormKind = 'mega' | 'regional' | 'gmax' | 'other'

/** Une ligne de la liste : une variété (forme ayant ses propres stats). */
export type Entry = {
  p: Pokemon
  s: Species
  /** Nom affiché : nom propre de la variété, sinon de l'espèce */
  name: Names
  /** Textes normalisés pour la recherche */
  search: string[]
  stage: Stage
  formKind: FormKind | null
  /** Ordre de jeu d'introduction de la forme (pour la disponibilité par jeu) */
  introOrder: number
  /** Région d'origine (espèce, ou région de la forme régionale) */
  region: string
}

const GEN_REGION = ['', 'kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'paldea']
const HISUI_SPECIES = new Set([899, 900, 901, 902, 903, 904, 905])

export function buildEntries(core: Core): Entry[] {
  const species = new Map(core.species.map((s) => [s.id, s]))
  const evolvesInto = new Set(core.species.filter((s) => s.from).map((s) => s.from!))
  const forms = new Map(core.forms.map((f) => [f.id, f]))
  const vgOrder = new Map(core.games.map((g) => [g.id, g.order]))

  return core.pokemon.map((p) => {
    const s = species.get(p.sp)!
    const hasPrev = !!s.from
    const hasNext = evolvesInto.has(s.id)
    const stage: Stage = hasPrev ? (hasNext ? 'middle' : 'final') : hasNext ? 'base' : 'single'
    const defForm = forms.get(p.forms[0])
    // Forme par défaut : nom de l'espèce (« Superdofin » plutôt que « Superdofin Forme Ordinaire »)
    const name = p.def ? s.n : (p.n ?? s.n)
    const formKind: FormKind | null = p.def
      ? null
      : p.kind === 'mega' || p.kind === 'primal'
        ? 'mega'
        : p.kind === 'gmax'
          ? 'gmax'
          : p.kind === 'regional'
            ? 'regional'
            : 'other'
    return {
      p,
      s,
      name,
      search: [...new Set([name.fr, name.en, s.n.fr, s.n.en, p.n?.fr ?? '', p.n?.en ?? ''].filter(Boolean).map(normalize))],
      stage,
      formKind,
      introOrder: defForm?.vg ? (vgOrder.get(defForm.vg) ?? 0) : 0,
      region: p.region ?? (HISUI_SPECIES.has(s.id) ? 'hisui' : GEN_REGION[s.gen]),
    }
  })
}

// ---------------------------------------------------------------- Filtres

export type StatKey = 0 | 1 | 2 | 3 | 4 | 5 | 'total'
export type Range = { min?: number; max?: number }

export type Filters = {
  query: string
  regions: string[]
  gens: number[]
  /** Pokédex régional (identifiant) */
  dex: number | null
  types: number[]
  typeMode: 'contains' | 'exact'
  ability: number | null
  move: number | null
  stats: Partial<Record<StatKey, Range>>
  status: Status[]
  stages: Stage[]
  forms: Record<FormKind, boolean>
  /** Suivi de capture (dans le jeu sélectionné) */
  capture: CaptureFilter | null
  favorites: boolean
}

export type CaptureFilter = 'missing' | 'seen' | 'caught' | 'shiny'

export const DEFAULT_FILTERS: Filters = {
  query: '',
  regions: [],
  gens: [],
  dex: null,
  types: [],
  typeMode: 'contains',
  ability: null,
  move: null,
  stats: {},
  status: [],
  stages: [],
  forms: { mega: false, regional: true, gmax: false, other: false },
  capture: null,
  favorites: false,
}

export type SortKey = 'auto' | 'national' | 'regional' | 'name' | StatKey | 'weight' | 'height'
export type Sort = { key: SortKey; dir: 1 | -1 }
export const DEFAULT_SORT: Sort = { key: 'auto', dir: 1 }

/** Ligne calculée pour le contexte courant (types et stats de la génération, numéro régional). */
export type Row = {
  e: Entry
  types: number[]
  stats: number[]
  total: number
  /** Numéro régional dans le Pokédex utilisé (sinon null) */
  regional: number | null
  /** Rang du Pokédex régional (pour classer les Pokédex de DLC après celui du jeu) */
  dexRank: number
}

export type FilterInput = {
  entries: Entry[]
  filters: Filters
  sort: Sort
  ctx: GameContext
  /** Pokémon capables d'apprendre l'attaque filtrée dans le jeu (null si non chargé) */
  moveLearners: Set<number> | null
  /** Restriction supplémentaire (contraintes d'une équipe) */
  allowed?: (e: Entry) => boolean
  /** Données personnelles : statut de capture par espèce, favoris (variétés) */
  personal?: { captures?: Map<number, 'seen' | 'caught' | 'shiny'>; favorites?: Set<number> }
}

const STATUS_TEST: Record<Exclude<Status, 'regular'>, (s: Species) => boolean | undefined> = {
  legendary: (s) => s.legendary,
  mythical: (s) => s.mythical,
  ultraBeast: (s) => s.ultraBeast,
  paradox: (s) => s.paradox,
  starter: (s) => s.starter,
  baby: (s) => s.baby,
}

/** Disponibilité d'une variété dans le jeu sélectionné. */
function availableInGame(e: Entry, ctx: GameContext, dexSet: Set<number> | null): boolean {
  if (!ctx.game) return true
  if (dexSet && !Object.keys(e.s.dex ?? {}).some((d) => dexSet.has(Number(d)))) return false
  if (e.introOrder > ctx.maxOrder) return false
  if (e.p.kind === 'mega') return ctx.mega
  if (e.p.kind === 'primal') return ctx.primal
  if (e.p.kind === 'gmax') return ctx.gmax
  return true
}

export function activeFilterCount(f: Filters): number {
  return (
    (f.regions.length ? 1 : 0) +
    (f.gens.length ? 1 : 0) +
    (f.dex !== null ? 1 : 0) +
    (f.types.length ? 1 : 0) +
    (f.ability !== null ? 1 : 0) +
    (f.move !== null ? 1 : 0) +
    Object.values(f.stats).filter((r) => r && (r.min !== undefined || r.max !== undefined)).length +
    (f.status.length ? 1 : 0) +
    (f.stages.length ? 1 : 0) +
    (JSON.stringify(f.forms) !== JSON.stringify(DEFAULT_FILTERS.forms) ? 1 : 0) +
    (f.capture ? 1 : 0) +
    (f.favorites ? 1 : 0)
  )
}

export function applyFilters({ entries, filters: f, sort, ctx, moveLearners, allowed, personal }: FilterInput): Row[] {
  const q = normalize(f.query)
  const qNum = /^\d+$/.test(q) ? Number(q) : null
  // Pokédex utilisés : celui choisi, sinon ceux du jeu
  const dexIds = f.dex !== null ? [f.dex] : ctx.dexes
  const dexSet = (ctx.game && dexIds.length) || f.dex !== null ? new Set(dexIds) : null
  const ranges = Object.entries(f.stats).filter(([, r]) => r && (r.min !== undefined || r.max !== undefined)) as [string, Range][]

  const gameDexSet = ctx.game && ctx.dexes.length ? new Set(ctx.dexes) : null

  const run = (fuzzy: boolean) => {
    const rows: Row[] = []
    for (const e of entries) {
      // Formes à inclure
      if (e.formKind && !f.forms[e.formKind]) continue
      if (!availableInGame(e, ctx, gameDexSet)) continue
      if (allowed && !allowed(e)) continue
      if (f.favorites && !personal?.favorites?.has(e.p.id)) continue
      if (f.capture && personal?.captures) {
        const st = personal.captures.get(e.s.id)
        // « Manquants » : ni capturé ni capturé shiny (un Pokémon seulement vu reste manquant)
        if (f.capture === 'missing' ? st === 'caught' || st === 'shiny' : f.capture === 'caught' ? st !== 'caught' && st !== 'shiny' : st !== f.capture) continue
      }

      // Numéro régional
      let regional: number | null = null
      let dexRank = 0
      if (dexSet) {
        const idx = dexIds.findIndex((d) => e.s.dex?.[d] !== undefined)
        if (idx < 0) continue
        regional = e.s.dex![dexIds[idx]]
        dexRank = idx
      }

      if (q) {
        const numberHit = qNum !== null && (e.s.id === qNum || regional === qNum)
        if (!numberHit && !textMatches(e.search, q, fuzzy)) continue
      }
      if (f.regions.length && !f.regions.includes(e.region)) continue
      if (f.gens.length && !f.gens.includes(e.s.gen)) continue
      if (f.status.length) {
        const ok = f.status.some((st) =>
          st === 'regular'
            ? !e.s.legendary && !e.s.mythical && !e.s.ultraBeast && !e.s.paradox
            : STATUS_TEST[st](e.s),
        )
        if (!ok) continue
      }
      if (f.stages.length && !f.stages.includes(e.stage)) continue

      const types = typesInGen(e.p, ctx.gen)
      if (f.types.length) {
        const hasAll = f.types.every((t) => types.includes(t))
        if (!hasAll) continue
        if (f.typeMode === 'exact' && types.length !== f.types.length) continue
      }
      if (f.ability !== null && !e.p.a.some(([id]) => id === f.ability)) continue
      if (f.move !== null && moveLearners && !moveLearners.has(e.p.id)) continue

      const stats = statsInGen(e.p, ctx.gen)
      const total = stats.reduce((a, b) => a + b, 0)
      let statsOk = true
      for (const [k, r] of ranges) {
        const v = k === 'total' ? total : stats[Number(k)]
        if ((r.min !== undefined && v < r.min) || (r.max !== undefined && v > r.max)) {
          statsOk = false
          break
        }
      }
      if (!statsOk) continue

      rows.push({ e, types, stats, total, regional, dexRank })
    }
    return rows
  }

  // Recherche exacte d'abord ; tolérance aux fautes seulement si rien ne correspond
  let rows = run(false)
  if (q && rows.length === 0) rows = run(true)

  return sortRows(rows, sort, !!dexSet)
}

export function effectiveSortKey(sort: Sort, hasRegional: boolean): Exclude<SortKey, 'auto'> {
  if (sort.key === 'auto') return hasRegional ? 'regional' : 'national'
  if (sort.key === 'regional' && !hasRegional) return 'national'
  return sort.key
}

const collator = new Intl.Collator('fr', { sensitivity: 'base' })

export function sortRows(rows: Row[], sort: Sort, hasRegional: boolean): Row[] {
  const key = effectiveSortKey(sort, hasRegional)
  const national = (a: Row, b: Row) => a.e.s.id - b.e.s.id || (a.e.p.def ? -1 : 0) - (b.e.p.def ? -1 : 0) || a.e.p.id - b.e.p.id
  const cmp: Record<Exclude<SortKey, 'auto'>, (a: Row, b: Row) => number> = {
    national,
    regional: (a, b) => a.dexRank - b.dexRank || (a.regional ?? 0) - (b.regional ?? 0) || national(a, b),
    name: (a, b) => collator.compare(a.e.name.fr, b.e.name.fr),
    0: (a, b) => a.stats[0] - b.stats[0],
    1: (a, b) => a.stats[1] - b.stats[1],
    2: (a, b) => a.stats[2] - b.stats[2],
    3: (a, b) => a.stats[3] - b.stats[3],
    4: (a, b) => a.stats[4] - b.stats[4],
    5: (a, b) => a.stats[5] - b.stats[5],
    total: (a, b) => a.total - b.total,
    weight: (a, b) => (a.e.p.w ?? 0) - (b.e.p.w ?? 0),
    height: (a, b) => (a.e.p.h ?? 0) - (b.e.p.h ?? 0),
  }
  const c = cmp[key]
  // À valeur égale, on garde l'ordre national
  return [...rows].sort((a, b) => sort.dir * c(a, b) || national(a, b))
}
