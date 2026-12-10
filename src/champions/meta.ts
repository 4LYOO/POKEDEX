import { useDataFile } from '../data/hooks'
import { chartForGen, effectiveness, typesInGen } from '../data/logic'
import type { Core, Pokemon } from '../data/schema'
import type { MoveData } from '../data/fiche'
import type { ChampionsFormat, Member } from '../team/model'
import { finalStats, gameRules } from '../team/rules'

// ---------------------------------------------------------------- Données (data/meta/champions.json)

export type MetaPokemon = {
  id: number
  usage: number
  items: [number, number][]
  abilities: [number, number][]
  moves: [number, number][]
  spreads: [number, number[], number][]
  teammates: [number, number][]
  counters: [number, number][]
  /** Natures les plus jouées (statistiques de tournoi, sans points de stats) */
  natures?: [number, number][]
}
export type MetaMember = { p: number; item: number | null; ability: number | null; moves: number[]; nature: number | null }
export type MetaTeam = { placing: number; player: string; country: string | null; record: [number, number, number]; members: MetaMember[] }
export type MetaTournament = { id: string; name: string; date: string; players: number; format: string; teams: MetaTeam[] }
/** Statistiques d'équipes de tournoi du règlement en vigueur (toutes les équipes publiées sur Limitless) ; `n` : équipes du Pokémon. */
export type FreshPokemon = MetaPokemon & { n: number }
export type FreshStats = { regulation: string; tournaments: number; teams: number; pokemon: FreshPokemon[] }
export type MetaFormat = {
  key: ChampionsFormat
  label: string
  detail: string
  battles: number
  pokemon: MetaPokemon[]
  tournaments: MetaTournament[]
  fresh?: FreshStats
  /** Règlement des statistiques classées (ajouté côté appli d'après `sources.smogon.regulation`) */
  statsRegulation?: string
}
export type Meta = {
  updatedAt: string
  sources: {
    smogon: { month: string; cutoff: number; regulation?: string }
    limitless: { days: number; minPlayers: number; regulation?: string | null; since?: string | null }
  }
  formats: MetaFormat[]
}

export const useMeta = () => useDataFile<Meta>('meta/champions.json')

/**
 * Chiffres de référence d'un format. Tant que Smogon n'a publié que le règlement précédent, la méta est celle des
 * équipes de tournoi du règlement en vigueur (`fresh`) ; les combats classés restent disponibles dans `ladder`.
 */
export type MetaView = {
  /** Format dont `pokemon` est la référence (tournois du règlement en vigueur ou combats classés) */
  f: MetaFormat
  /** Vrai si `f.pokemon` vient des équipes de tournoi du règlement en vigueur */
  fromTournaments: boolean
  /** Règlement des chiffres de `f.pokemon` */
  regulation?: string
  /** Combats classés du règlement précédent, quand ils ne sont plus la référence */
  ladder?: MetaFormat
}
export function metaView(meta: Meta | null | undefined, key: ChampionsFormat): MetaView | undefined {
  const f0 = meta?.formats.find((x) => x.key === key)
  if (!f0 || !meta) return undefined
  const ladderReg = meta.sources.smogon.regulation
  const fresh = f0.fresh
  if (fresh?.teams && ladderReg && ladderReg !== fresh.regulation) {
    const pokemon = [...fresh.pokemon].sort((a, b) => b.usage - a.usage)
    return { f: { ...f0, pokemon, statsRegulation: fresh.regulation }, fromTournaments: true, regulation: fresh.regulation, ladder: { ...f0, statsRegulation: ladderReg } }
  }
  return { f: { ...f0, statsRegulation: ladderReg }, fromTournaments: false, regulation: ladderReg }
}

export const CHAMPIONS_GEN = 9
export const CHAMPIONS_RULES = gameRules('champions', CHAMPIONS_GEN)

// ---------------------------------------------------------------- Tier list

export const TIERS = [
  { key: 'S', min: 0.2, label: 'Incontournables' },
  { key: 'A', min: 0.1, label: 'Piliers de la méta' },
  { key: 'B', min: 0.05, label: 'Très joués' },
  { key: 'C', min: 0.02, label: 'Choix solides' },
  { key: 'D', min: 0, label: 'Choix de niche' },
] as const
export type TierKey = (typeof TIERS)[number]['key']

/** Tier d'après le taux d'utilisation (part des équipes, joueurs les mieux classés). */
export const tierOf = (usage: number): TierKey => TIERS.find((t) => usage >= t.min)!.key

/**
 * Cœurs d'équipe : paires jouées ensemble, estimées par usage(A) × part de B parmi les partenaires de A.
 * La paire garde la meilleure des deux estimations (A→B ou B→A).
 */
export function cores(format: MetaFormat, n = 24): { a: number; b: number; share: number }[] {
  const pairs = new Map<string, { a: number; b: number; share: number }>()
  for (const p of format.pokemon.slice(0, 60))
    for (const [b, t] of p.teammates) {
      const [x, y] = p.id < b ? [p.id, b] : [b, p.id]
      const share = p.usage * t
      const k = `${x}:${y}`
      if ((pairs.get(k)?.share ?? 0) < share) pairs.set(k, { a: x, b: y, share })
    }
  return [...pairs.values()].sort((u, v) => v.share - u.share).slice(0, n)
}

/** Paires les plus fréquentes dans les équipes de tournoi (top cut), avec meilleur classement. */
export function tournamentCores(tournaments: MetaTournament[], n = 20): { a: number; b: number; count: number; best: number }[] {
  const pairs = new Map<string, { a: number; b: number; count: number; best: number }>()
  for (const t of tournaments)
    for (const team of t.teams) {
      const ids = [...new Set(team.members.map((m) => m.p))].sort((x, y) => x - y)
      for (let i = 0; i < ids.length; i++)
        for (let j = i + 1; j < ids.length; j++) {
          const k = `${ids[i]}:${ids[j]}`
          const prev = pairs.get(k) ?? { a: ids[i], b: ids[j], count: 0, best: Infinity }
          prev.count++
          prev.best = Math.min(prev.best, team.placing)
          pairs.set(k, prev)
        }
    }
  return [...pairs.values()].sort((u, v) => v.count - u.count || u.best - v.best).slice(0, n)
}

/** Utilisation cumulée d'un champ (objets, attaques…) sur tout le format : somme de usage × part. */
export function aggregate(format: MetaFormat, field: 'items' | 'moves' | 'abilities', n = 15): [number, number][] {
  const sum = new Map<number, number>()
  for (const p of format.pokemon) for (const [id, share] of p[field]) sum.set(id, (sum.get(id) ?? 0) + p.usage * share)
  return [...sum].sort((a, b) => b[1] - a[1]).slice(0, n)
}

// ---------------------------------------------------------------- Archétypes (description automatique d'une équipe)

const WEATHER: Record<string, string> = { drizzle: 'Pluie', drought: 'Soleil', 'sand-stream': 'Sable', 'snow-warning': 'Neige' }
const TERRAIN: Record<string, string> = {
  'grassy-surge': 'Champ Herbu',
  'psychic-surge': 'Champ Psychique',
  'electric-surge': 'Champ Électrifié',
  'misty-surge': 'Champ Brumeux',
}

/** Étiquettes factuelles d'une équipe : climat, champ, Distorsion, Vent Arrière, Bluff, Intimidation, Méga. */
export function teamTags(
  members: { p: number; ability: number | null; moves: number[]; item?: number | null }[],
  lookups: { abilityKey: (id: number) => string | undefined; moveKey: (id: number) => string | undefined; isMegaStone: (id: number) => boolean },
): string[] {
  const tags: string[] = []
  const abilities = members.map((m) => (m.ability ? lookups.abilityKey(m.ability) : undefined))
  const moveCount = (key: string) => members.filter((m) => m.moves.some((id) => lookups.moveKey(id) === key)).length
  for (const a of abilities) if (a && WEATHER[a] && !tags.includes(WEATHER[a])) tags.push(WEATHER[a])
  for (const a of abilities) if (a && TERRAIN[a] && !tags.includes(TERRAIN[a])) tags.push(TERRAIN[a])
  if (moveCount('trick-room')) tags.push('Distorsion')
  if (moveCount('tailwind')) tags.push('Vent Arrière')
  const fakeOut = moveCount('fake-out')
  if (fakeOut) tags.push(fakeOut > 1 ? `Bluff ×${fakeOut}` : 'Bluff')
  const intimidate = abilities.filter((a) => a === 'intimidate').length
  if (intimidate) tags.push(intimidate > 1 ? `Intimidation ×${intimidate}` : 'Intimidation')
  if (moveCount('follow-me') + moveCount('rage-powder')) tags.push('Redirection')
  if (moveCount('perish-song')) tags.push('Requiem')
  const megas = members.filter((m) => m.item && lookups.isMegaStone(m.item)).length
  if (megas) tags.push(megas > 1 ? `${megas} Méga-Gemmes` : 'Méga-Évolution')
  return tags
}

// ---------------------------------------------------------------- Liens entre équipe et méta

/** Entrées de la méta pour un membre : forme Méga choisie, puis forme de base. */
export function metaFor(format: MetaFormat, m: Pick<Member, 'pokemonId' | 'mega'>): MetaPokemon | undefined {
  const by = (id: number | null) => (id ? format.pokemon.find((x) => x.id === id) : undefined)
  return by(m.mega) ?? by(m.pokemonId)
}

/** Vitesse finale (niveau 50) d'un set : nature et points de stats. */
export function speedOf(core: Core, p: Pokemon, sp: number[], natureId: number | null): number {
  const nature = core.natures.find((n) => n.id === natureId)
  const stats = finalStats({ base: p.s, level: 50, evs: sp, ivs: [31, 31, 31, 31, 31, 31], nature, rules: CHAMPIONS_RULES })
  return stats?.[5] ?? 0
}

// ---------------------------------------------------------------- Conseils de construction

export type Advice = { level: 'warn' | 'info' | 'ok'; title: string; detail?: string }

type AdviceInput = {
  core: Core
  members: Member[]
  format: ChampionsFormat
  meta: MetaFormat | undefined
  moves: Map<number, MoveData>
  itemName: (id: number) => string
  pokemonName: (id: number) => string
  isMegaStone: (id: number) => boolean
}

const PROTECT = new Set(['protect', 'detect', 'spiky-shield', 'kings-shield', 'baneful-bunker', 'silk-trap', 'burning-bulwark', 'obstruct'])
const SPEED_CONTROL = new Set(['tailwind', 'trick-room', 'icy-wind', 'electroweb', 'thunder-wave', 'bulldoze', 'scary-face', 'rock-tomb'])

/** Vérifications et conseils propres à Champions (règles du format, méta, équilibre). */
export function championsAdvice({ core, members, format, meta, moves, itemName, pokemonName, isMegaStone }: AdviceInput): Advice[] {
  const out: Advice[] = []
  const picked = format === 'doubles' ? 4 : 3
  if (members.length < 6) out.push({ level: 'warn', title: `Équipe incomplète : ${members.length}/6`, detail: `On inscrit 6 Pokémon et on en choisit ${picked} à chaque combat.` })

  // Règles du format
  const species = new Map<number, number>()
  for (const m of members) {
    const sp = core.pokemon.find((p) => p.id === m.pokemonId)?.sp ?? 0
    species.set(sp, (species.get(sp) ?? 0) + 1)
  }
  if ([...species.values()].some((n) => n > 1)) out.push({ level: 'warn', title: 'Clause d’espèce : une espèce est présente deux fois' })
  const items = new Map<number, number>()
  for (const m of members) if (m.item) items.set(m.item, (items.get(m.item) ?? 0) + 1)
  for (const [id, n] of items) if (n > 1) out.push({ level: 'warn', title: `Clause d’objet : ${itemName(id)} est tenu ${n} fois` })
  const noItem = members.filter((m) => !m.item)
  if (noItem.length) out.push({ level: 'info', title: `${noItem.length} Pokémon sans objet`, detail: noItem.map((m) => pokemonName(m.pokemonId)).join(', ') })
  const incomplete = members.filter((m) => m.moves.filter((x) => x !== null).length < 4)
  if (incomplete.length) out.push({ level: 'warn', title: 'Attaques incomplètes', detail: incomplete.map((m) => pokemonName(m.pokemonId)).join(', ') })
  const spLeft = members.filter((m) => m.evs.reduce((a, b) => a + b, 0) < 66)
  if (spLeft.length) out.push({ level: 'info', title: 'Points de stats non dépensés', detail: spLeft.map((m) => `${pokemonName(m.pokemonId)} (${66 - m.evs.reduce((a, b) => a + b, 0)})`).join(', ') })
  const megas = members.filter((m) => m.item && isMegaStone(m.item))
  if (megas.length > 1)
    out.push({ level: 'info', title: `${megas.length} Méga-Gemmes`, detail: 'Une seule Méga-Évolution par combat : avoir deux options permet d’adapter le choix à l’adversaire.' })

  // Habitudes du double
  const moveKey = (id: number | null) => (id ? moves.get(id)?.key : undefined)
  const has = (m: Member, set: Set<string>) => m.moves.some((id) => set.has(moveKey(id) ?? ''))
  if (format === 'doubles' && members.length) {
    const protect = members.filter((m) => has(m, PROTECT)).length
    if (protect < Math.min(3, members.length))
      out.push({ level: 'info', title: `Abri (ou équivalent) sur ${protect}/${members.length} Pokémon`, detail: 'En double, la plupart des équipes de tournoi le jouent sur 4 à 6 Pokémon.' })
    if (!members.some((m) => has(m, SPEED_CONTROL)))
      out.push({ level: 'info', title: 'Pas de contrôle de la vitesse', detail: 'Vent Arrière, Distorsion, Vent Glace ou Toile Élek aident à jouer en premier.' })
  }

  // Menaces de la méta sans réponse super efficace
  if (meta && members.length) {
    const chart = chartForGen(core, CHAMPIONS_GEN)
    const threats = meta.pokemon.slice(0, 12)
    const unanswered: string[] = []
    for (const t of threats) {
      const tp = core.pokemon.find((p) => p.id === t.id)
      if (!tp) continue
      const tTypes = typesInGen(tp, CHAMPIONS_GEN)
      const hit = members.some((m) =>
        m.moves.some((id) => {
          const mv = id ? moves.get(id) : undefined
          return mv && mv.c !== 1 && (mv.p ?? 0) > 0 && effectiveness(chart, mv.t, tTypes) > 1
        }),
      )
      if (!hit) unanswered.push(pokemonName(t.id))
    }
    if (unanswered.length)
      out.push({ level: 'warn', title: `Aucune attaque super efficace contre ${unanswered.length} menace${unanswered.length > 1 ? 's' : ''} du top 12`, detail: unanswered.join(', ') })
    else out.push({ level: 'ok', title: 'Toutes les menaces du top 12 subissent au moins une attaque super efficace' })
  }

  if (!out.some((a) => a.level === 'warn')) out.push({ level: 'ok', title: 'Équipe conforme aux règles du format' })
  return out
}
