/**
 * Partenaires suggérés pour une équipe Champions : chaque proposition est notée par critères indépendants, tous tirés
 * des données (statistiques Smogon, équipes de tournoi, types, attaques et talents les plus joués), et chaque point
 * gagné ou perdu est expliqué par une phrase.
 */
import type { MoveData } from '../data/fiche'
import { chartForGen, effectiveness, typesInGen } from '../data/logic'
import type { Core, Pokemon } from '../data/schema'
import { defenseTable, memberMultiplier } from '../team/analysis'
import type { Member } from '../team/model'
import { ccSpread, tagLabel, type CCSet, type CCTeam, type CoupCritique } from './coupcritique'
import { CHAMPIONS_GEN, CHAMPIONS_RULES, metaFor, type FreshPokemon, type MetaFormat, type MetaPokemon } from './meta'

// ---------------------------------------------------------------- Rôles et stratégies

/** Un set « habituel » : attaque jouée dans au moins 25 % des sets, talent dans au moins 40 %. */
const MOVE_SHARE = 0.25
const ABILITY_SHARE = 0.4

type Role = { key: string; label: string; gives: string; moves?: string[]; abilities?: string[]; formats?: ('doubles' | 'singles')[] }
export const ROLES: Role[] = [
  { key: 'speed', label: 'Contrôle de la vitesse', gives: 'du contrôle de la vitesse', moves: ['tailwind', 'trick-room', 'icy-wind', 'electroweb', 'thunder-wave', 'bulldoze', 'scary-face', 'rock-tomb', 'string-shot'] },
  { key: 'fakeout', label: 'Bluff', gives: 'Bluff', moves: ['fake-out'], formats: ['doubles'] },
  { key: 'intimidate', label: 'Intimidation', gives: 'Intimidation', abilities: ['intimidate'] },
  { key: 'redirect', label: 'Redirection', gives: 'de la redirection', moves: ['follow-me', 'rage-powder'], abilities: ['lightning-rod', 'storm-drain'], formats: ['doubles'] },
  { key: 'screens', label: 'Écrans', gives: 'des écrans', moves: ['reflect', 'light-screen', 'aurora-veil'] },
  { key: 'pivot', label: 'Relais (retour au banc)', gives: 'un relais (retour au banc)', moves: ['u-turn', 'volt-switch', 'parting-shot', 'flip-turn', 'teleport', 'chilly-reception'], formats: ['singles'] },
  { key: 'hazards', label: 'Pièges (Piège de Roc…)', gives: 'des pièges d’entrée', moves: ['stealth-rock', 'spikes', 'toxic-spikes', 'sticky-web'], formats: ['singles'] },
]

type Strategy = {
  key: string
  label: string
  /** Mettent en place la stratégie */
  setters: { moves?: string[]; abilities?: string[] }
  /** En profitent : talents, attaques, types d'attaque renforcés */
  abusers: { moves?: string[]; abilities?: string[]; attackType?: number; slow?: boolean }
  /** Phrase « Profite de … » */
  benefit: string
}
// Types : 10 Feu, 11 Eau, 13 Électrik, 14 Psy, 12 Plante
export const STRATEGIES: Strategy[] = [
  {
    key: 'trick-room',
    label: 'Distorsion',
    setters: { moves: ['trick-room'] },
    abusers: { slow: true },
    benefit: 'Lent et puissant : frappe en premier sous Distorsion',
  },
  {
    key: 'sun',
    label: 'Soleil',
    setters: { moves: ['sunny-day'], abilities: ['drought', 'orichalcum-pulse'] },
    abusers: { abilities: ['chlorophyll', 'solar-power', 'protosynthesis', 'flower-gift', 'harvest'], moves: ['solar-beam', 'solar-blade', 'weather-ball'], attackType: 10 },
    benefit: 'Renforcé par le Soleil',
  },
  {
    key: 'rain',
    label: 'Pluie',
    setters: { moves: ['rain-dance'], abilities: ['drizzle'] },
    abusers: { abilities: ['swift-swim', 'rain-dish', 'dry-skin', 'hydration'], moves: ['thunder', 'hurricane', 'weather-ball'], attackType: 11 },
    benefit: 'Renforcé par la Pluie',
  },
  {
    key: 'sand',
    label: 'Tempête de sable',
    setters: { moves: ['sandstorm'], abilities: ['sand-stream', 'sand-spit'] },
    abusers: { abilities: ['sand-rush', 'sand-force', 'sand-veil'], moves: ['weather-ball'] },
    benefit: 'Renforcé par la Tempête de sable',
  },
  {
    key: 'snow',
    label: 'Neige',
    setters: { moves: ['snowscape', 'chilly-reception'], abilities: ['snow-warning'] },
    abusers: { abilities: ['slush-rush', 'ice-body', 'snow-cloak'], moves: ['blizzard', 'aurora-veil', 'weather-ball'] },
    benefit: 'Renforcé par la Neige',
  },
  {
    key: 'electric-terrain',
    label: 'Champ Électrifié',
    setters: { moves: ['electric-terrain'], abilities: ['electric-surge', 'hadron-engine'] },
    abusers: { abilities: ['quark-drive', 'surge-surfer'], moves: ['rising-voltage'], attackType: 13 },
    benefit: 'Renforcé par le Champ Électrifié',
  },
  {
    key: 'psychic-terrain',
    label: 'Champ Psychique',
    setters: { moves: ['psychic-terrain'], abilities: ['psychic-surge'] },
    abusers: { moves: ['expanding-force'], attackType: 14 },
    benefit: 'Renforcé par le Champ Psychique',
  },
  {
    key: 'grassy-terrain',
    label: 'Champ Herbu',
    setters: { moves: ['grassy-terrain'], abilities: ['grassy-surge', 'seed-sower'] },
    abusers: { moves: ['grassy-glide'], attackType: 12 },
    benefit: 'Renforcé par le Champ Herbu',
  },
]

// ---------------------------------------------------------------- Résultats

export type ReasonKind = 'synergy' | 'tournament' | 'community' | 'defense' | 'offense' | 'role' | 'strategy' | 'usage' | 'warning'
/** `short` : version courte pour les duos (« Résiste à Électrik », « Intimidation »). */
export type Reason = { kind: ReasonKind; text: string; points: number; short?: string }
/** `cover` : multiplicateur reçu pour chaque faiblesse partagée de l'équipe. */
/**
 * `cover` : multiplicateur reçu pour chaque faiblesse partagée de l'équipe.
 * `set` : statistiques de set retenues (tournois du règlement en vigueur si les statistiques classées sont en retard) ;
 * `source` : leur provenance, affichée.
 */
export type Partner = {
  id: number
  score: number
  reasons: Reason[]
  by: Record<ReasonKind, number>
  cover: Record<number, number>
  set: MetaPokemon
  source: string
  /** Sets stratégiques de Coup Critique pour ce Pokémon (format de l'équipe, règlement le plus récent d'abord) */
  ccSets: CCSet[]
}
export type Combo = { ids: [number, number]; score: number; reasons: string[] }
export type SimilarTeam = { tournament: string; tournamentName: string; placing: number; player: string; players: number; shared: number[]; others: number[] }
export type Diagnosis = {
  sharedWeak: number[]
  threats: number[]
  missingRoles: string[]
  strategies: { label: string; setters: number[] }[]
}
/** Équipe publiée sur Coup Critique qui partage des Pokémon avec l'équipe */
export type SimilarCC = { team: CCTeam; shared: number[]; others: number[] }
export type PartnerReport = { diagnosis: Diagnosis; partners: Partner[]; combos: Combo[]; similar: SimilarTeam[]; similarCC: SimilarCC[] }

export const KIND_LABEL: Record<ReasonKind, string> = {
  synergy: 'Synergie',
  tournament: 'Tournois',
  community: 'Coup Critique',
  defense: 'Défense',
  offense: 'Attaque',
  role: 'Rôle',
  strategy: 'Stratégie',
  usage: 'Popularité',
  warning: 'Attention',
}

type Input = {
  core: Core
  meta: MetaFormat
  members: Member[]
  format: 'doubles' | 'singles'
  moves: Map<number, MoveData>
  abilityKey: (id: number) => string | undefined
  /** Variétés autorisées par le règlement en vigueur (formes Méga comprises) */
  allowed: Set<number> | null
  /** Variétés apparues avec le règlement en vigueur */
  newcomers?: Set<number>
  names: { pokemon: (id: number) => string; type: (id: number) => string; move: (id: number) => string; ability: (id: number) => string }
  /** Équipes publiées et sets stratégiques de Coup Critique */
  community?: CoupCritique | null
}

const pctFr = (x: number) => `${Math.round(x * 100)} %`
const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} et ${xs.at(-1)}`)
const placingFr = (n: number) => (n === 1 ? '1er' : `${n}e`)

/** Ce qu'un Pokémon apporte : attaques et talents (membre de l'équipe, ou set habituel de la méta). */
type Kit = { moves: Set<string>; abilities: Set<string>; attacks: { key: string; id: number; type: number; share: number }[] }

function kitOfMember(m: Member, moves: Map<number, MoveData>, abilityKey: Input['abilityKey']): Kit {
  const mv = m.moves.map((id) => (id ? moves.get(id) : undefined)).filter((x): x is MoveData => !!x)
  return {
    moves: new Set(mv.map((x) => x.key)),
    abilities: new Set(m.ability ? [abilityKey(m.ability) ?? ''] : []),
    attacks: mv.filter((x) => x.c !== 1 && (x.p ?? 0) > 0).map((x) => ({ key: x.key, id: x.id, type: x.t, share: 1 })),
  }
}

function kitOfMeta(e: MetaPokemon, moves: Map<number, MoveData>, abilityKey: Input['abilityKey']): Kit & { moveShare: Map<string, [number, number]>; abilityShare: Map<string, [number, number]> } {
  const moveShare = new Map<string, [number, number]>()
  for (const [id, share] of e.moves) {
    const mv = moves.get(id)
    if (mv && share >= MOVE_SHARE) moveShare.set(mv.key, [id, share])
  }
  const abilityShare = new Map<string, [number, number]>()
  for (const [id, share] of e.abilities) {
    const k = abilityKey(id)
    if (k && share >= ABILITY_SHARE) abilityShare.set(k, [id, share])
  }
  const attacks = [...moveShare.values()]
    .map(([id, share]) => ({ mv: moves.get(id)!, share }))
    .filter(({ mv }) => mv.c !== 1 && (mv.p ?? 0) > 0)
    .map(({ mv, share }) => ({ key: mv.key, id: mv.id, type: mv.t, share }))
  return { moves: new Set(moveShare.keys()), abilities: new Set(abilityShare.keys()), attacks, moveShare, abilityShare }
}

const provides = (kit: Kit, r: { moves?: string[]; abilities?: string[] }) =>
  (r.moves ?? []).some((k) => kit.moves.has(k)) || (r.abilities ?? []).some((k) => kit.abilities.has(k))

/** Attaquant lent et puissant (Distorsion) : Vitesse de base ≤ 50 et Attaque ou Attaque Spéciale ≥ 100. */
const isSlowHitter = (p: Pokemon) => p.s[5] <= 50 && Math.max(p.s[1], p.s[3]) >= 100

function abuses(s: Strategy, p: Pokemon, kit: Kit): boolean {
  if (s.abusers.slow) return isSlowHitter(p)
  if (provides(kit, s.abusers)) return true
  return s.abusers.attackType !== undefined && kit.attacks.some((a) => a.type === s.abusers.attackType && a.share >= 0.4)
}

// ---------------------------------------------------------------- Calcul

export function partnerReport({ core, meta, members, format, moves, abilityKey, allowed, newcomers, names, community }: Input, limit = 24): PartnerReport {
  const ccTeams = (community?.teams ?? []).filter((t) => t.format === format)
  const ccSetsOf = (id: number) =>
    (community?.sets ?? []).filter((x) => x.pokemon === id && x.format === format).sort((a, b) => b.regulation.localeCompare(a.regulation) || b.date.localeCompare(a.date))
  // Statistiques classées (Smogon) d'un règlement antérieur : les tournois du règlement en vigueur prennent le relais
  const fresh = meta.fresh && meta.fresh.teams > 0 ? meta.fresh : null
  const lag = !!fresh && !!meta.statsRegulation && meta.statsRegulation !== fresh.regulation
  const ranked = lag ? ` (combats classés du règlement ${meta.statsRegulation})` : ''
  const freshOf = (id: number) => fresh?.pokemon.find((x) => x.id === id)
  const byId = new Map(core.pokemon.map((p) => [p.id, p]))
  const speciesOf = (id: number) => byId.get(id)?.sp
  const present = new Set(members.map((m) => speciesOf(m.pokemonId)))
  const chart = chartForGen(core, CHAMPIONS_GEN)
  const memberKits = members.map((m) => ({
    m,
    kit: kitOfMember(m, moves, abilityKey),
    entry: metaFor(meta, m),
    fresh: fresh ? (metaFor({ ...meta, pokemon: fresh.pokemon }, m) as FreshPokemon | undefined) : undefined,
    form: byId.get(m.mega ?? m.pokemonId)!,
  }))

  // ---- Diagnostic de l'équipe
  const defense = defenseTable(core, members, CHAMPIONS_RULES)
  const shared = defense.filter((d) => d.shared)
  const threats = (lag ? fresh!.pokemon : meta.pokemon)
    .filter((t) => !present.has(speciesOf(t.id)))
    .slice(0, 12)
    .filter((t) => {
      const types = typesInGen(byId.get(t.id)!, CHAMPIONS_GEN)
      return !memberKits.some(({ kit }) => kit.attacks.some((a) => effectiveness(chart, a.type, types) > 1))
    })
    .map((t) => t.id)
  const roles = ROLES.filter((r) => !r.formats || r.formats.includes(format))
  const missingRoles = members.length ? roles.filter((r) => !memberKits.some(({ kit }) => provides(kit, r))) : []
  const teamStrategies = STRATEGIES.map((s) => ({ s, setters: memberKits.filter(({ kit }) => provides(kit, s.setters)).map(({ form }) => form.id) })).filter((x) => x.setters.length)
  // Stratégies dont l'équipe compte des bénéficiaires mais pas d'initiateur
  const wantedSetters = STRATEGIES.filter((s) => !s.abusers.slow && !teamStrategies.some((t) => t.s === s)).map((s) => ({
    s,
    abusers: memberKits.filter(({ kit, form }) => (s.abusers.abilities ?? []).some((k) => kit.abilities.has(k)) || (s.abusers.moves ?? []).some((k) => kit.moves.has(k) && k !== 'weather-ball') || (s.abusers.slow && isSlowHitter(form))).map(({ form }) => form.id),
  })).filter((x) => x.abusers.length)
  const megaCount = members.filter((m) => m.mega).length
  const tournamentTeams = meta.tournaments.flatMap((t) => t.teams.map((team) => ({ t, team, species: new Set(team.members.map((x) => speciesOf(x.p))) })))

  // ---- Candidats : Pokémon de la méta autorisés, espèce absente de l'équipe
  const partners: Partner[] = []
  const candidates = [...new Set([...meta.pokemon.map((x) => x.id), ...(fresh?.pokemon.map((x) => x.id) ?? [])])]
  for (const cid of candidates) {
    const p = byId.get(cid)
    if (!p || present.has(p.sp) || (allowed && !allowed.has(cid))) continue
    const ranked0 = meta.pokemon.find((x) => x.id === cid)
    const fr = freshOf(cid)
    // Set retenu : tournois du règlement en vigueur (assez d'équipes) si les statistiques classées sont en retard
    const useFresh = !!fr && (lag ? fr.n >= 8 || !ranked0 : !ranked0)
    // Statistiques de tournoi sans points de stats : répartition des équipes ou sets de Coup Critique si connue
    const cs = useFresh && !ranked0?.spreads.length ? ccSpread(community, cid, format) : null
    const e: MetaPokemon = useFresh ? { ...fr!, spreads: ranked0?.spreads.length ? ranked0.spreads : cs ? [cs] : [] } : ranked0!
    const source =
      (useFresh ? `${fr!.n} équipes de tournoi ${fresh!.regulation}` : `combats classés${lag ? ` du règlement ${meta.statsRegulation}` : ''}`) +
      (cs ? ' · points de stats : Coup Critique' : '')
    const kit = kitOfMeta(e, moves, abilityKey)
    const reasons: Reason[] = []
    const add = (kind: ReasonKind, points: number, text: string, short?: string) => reasons.push({ kind, points, text, short })
    // Fiabilité des parts de partenaires d'un Pokémon rare (peu d'équipes) : réduite sous 5 % d'utilisation
    const reliability = Math.min(1, (ranked0?.usage ?? 0) / 0.05)

    // Synergie (Smogon) : part des équipes d'un membre qui jouent le candidat, ou l'inverse
    const often: string[] = []
    const oftenBack: string[] = []
    let synergy = 0
    for (const { entry, form } of memberKits) {
      const there = entry?.teammates.find(([id]) => speciesOf(id) === p.sp)?.[1] ?? 0
      const back = (ranked0?.teammates.find(([id]) => speciesOf(id) === form.sp)?.[1] ?? 0) * reliability
      if (Math.max(there, back) < 0.05) continue
      synergy += Math.max(there, back) * (lag ? 4 : 8)
      if (there >= back) often.push(`${names.pokemon(form.id)} (${pctFr(there)})`)
      else oftenBack.push(`${names.pokemon(form.id)} (${pctFr(ranked0!.teammates.find(([id]) => speciesOf(id) === form.sp)![1])})`)
    }
    if (often.length) add('synergy', synergy * (often.length / (often.length + oftenBack.length)), `Présent dans les équipes de ${list(often)}${ranked || ' (combats classés)'}`)
    if (oftenBack.length)
      add('synergy', synergy * (oftenBack.length / (often.length + oftenBack.length)), `Ses équipes comptent souvent ${list(oftenBack)}${ranked || ' (combats classés)'}${reliability < 1 ? ' : peu joué, tendance moins sûre' : ''}`)

    // Tournois du règlement en vigueur (toutes les équipes publiées) : partenaires fréquents
    if (fresh) {
      const withMembers: string[] = []
      let pts = 0
      for (const { fresh: mf, form } of memberKits) {
        const there = mf && mf.n >= 5 ? (mf.teammates.find(([id]) => speciesOf(id) === p.sp)?.[1] ?? 0) : 0
        const back = fr && fr.n >= 5 ? (fr.teammates.find(([id]) => speciesOf(id) === form.sp)?.[1] ?? 0) : 0
        const share = Math.max(there, back)
        if (share < 0.1) continue
        pts += share * (lag ? 8 : 4)
        withMembers.push(`${names.pokemon(form.id)} (${pctFr(share)})`)
      }
      if (withMembers.length) add('tournament', pts, `Souvent associé en tournoi ${fresh.regulation} à ${list(withMembers)}`)
    }

    // Tournois : équipes qui l'associent à des membres de l'équipe
    if (members.length) {
      const withTeam = tournamentTeams.filter((x) => x.species.has(p.sp)).map((x) => ({ ...x, common: [...present].filter((s) => x.species.has(s)).length })).filter((x) => x.common > 0)
      if (withTeam.length) {
        const best = Math.min(...withTeam.map((x) => x.team.placing))
        const most = Math.max(...withTeam.map((x) => x.common))
        add(
          'tournament',
          Math.min(fresh ? 2 : 6, withTeam.reduce((a, x) => a + x.common, 0)),
          `Associé à ${most > 1 ? `${most} de vos Pokémon` : 'un de vos Pokémon'} dans ${withTeam.length} équipe${withTeam.length > 1 ? 's' : ''} de tournoi (meilleur classement : ${placingFr(best)})`,
        )
      }
    }

    // Défense : faiblesses partagées, talent habituel compris (Lévitation, Absorb Volt…)
    const ability = [...kit.abilityShare.values()][0]?.[0] ?? e.abilities[0]?.[0] ?? null
    const probe = { uid: 'x', pokemonId: e.id, mega: null, ability } as unknown as Member
    const imm: string[] = []
    const res: string[] = []
    const worse: string[] = []
    let byAbility = ''
    const cover: Record<number, number> = {}
    for (const d of shared) {
      const { value, byAbility: viaAbility } = memberMultiplier(core, probe, d.attack, CHAMPIONS_RULES)
      cover[d.attack] = value
      if (value === 0) {
        imm.push(names.type(d.attack))
        if (viaAbility && ability) byAbility = names.ability(ability)
      } else if (value < 1) res.push(names.type(d.attack))
      else if (value > 1) worse.push(names.type(d.attack))
    }
    if (imm.length) add('defense', imm.length * 3, `Immunisé contre ${list(imm)}${byAbility ? ` grâce à ${byAbility}` : ''}, faiblesse partagée de votre équipe`, `Immunisé contre ${list(imm)}`)
    if (res.length) add('defense', res.length * 1.5, `Résiste à ${list(res)}, faiblesse partagée de votre équipe`, `Résiste à ${list(res)}`)
    if (worse.length) add('warning', -1.5 * worse.length, `Faible lui aussi à ${list(worse)} : aggrave une faiblesse partagée`)

    // Attaque : menaces du top 12 que l'équipe ne touche pas en super efficace
    // (attaques d'au moins 60 de puissance : une attaque faible ne répond pas vraiment à une menace)
    const answered: string[] = []
    const answeredIds: number[] = []
    for (const t of threats) {
      if (speciesOf(t) === p.sp) continue
      const types = typesInGen(byId.get(t)!, CHAMPIONS_GEN)
      const hit = kit.attacks
        .filter((a) => (moves.get(a.id)?.p ?? 0) >= 60 && effectiveness(chart, a.type, types) > 1)
        .sort((a, b) => (moves.get(b.id)?.p ?? 0) * b.share - (moves.get(a.id)?.p ?? 0) * a.share)[0]
      if (hit) {
        answered.push(`${names.pokemon(t)} (${names.move(hit.id)})`)
        answeredIds.push(t)
      }
    }
    if (answered.length)
      add(
        'offense',
        Math.min(6, answered.length * 1.5),
        `Ses attaques habituelles touchent en super efficace ${list(answered)}, menace${answered.length > 1 ? 's' : ''} du top 12 que votre équipe ne touche pas`,
        `Touche ${list(answeredIds.map(names.pokemon))}`,
      )

    // Rôles qui manquent à l'équipe
    for (const r of missingRoles) {
      const mv = (r.moves ?? []).map((k) => kit.moveShare.get(k)).find(Boolean)
      const ab = (r.abilities ?? []).map((k) => kit.abilityShare.get(k)).find(Boolean)
      if (mv) add('role', 2.5, `Apporte ${r.gives}, absent de l’équipe : ${names.move(mv[0])} dans ${pctFr(mv[1])} de ses sets`, names.move(mv[0]))
      else if (ab) add('role', 2.5, `Apporte ${r.gives}, absent de l’équipe : talent ${names.ability(ab[0])} dans ${pctFr(ab[1])} de ses sets`, names.ability(ab[0]))
    }

    // Stratégies : profite de celles de l'équipe, ou met en place celle dont l'équipe a besoin
    for (const { s, setters } of teamStrategies)
      if (abuses(s, p, kit)) add('strategy', 3, `${s.benefit} (${s.label} de ${list(setters.map(names.pokemon))})${s.abusers.slow ? ` : Vitesse de base ${p.s[5]}` : ''}`, `Profite : ${s.label}`)
    for (const { s, abusers } of wantedSetters)
      if (provides(kit, s.setters)) add('strategy', 3, `Met en place : ${s.label}, dont profite${abusers.length > 1 ? 'nt' : ''} ${list(abusers.map(names.pokemon))}`, `Lance : ${s.label}`)

    // Coup Critique : équipes publiées du règlement en vigueur qui l'associent à des membres de l'équipe
    if (members.length && ccTeams.length) {
      const withTeam = ccTeams
        .map((t) => ({ t, species: new Set(t.members.map((x) => speciesOf(x.p))) }))
        .filter((x) => x.species.has(p.sp))
        .map((x) => ({ ...x, common: memberKits.filter(({ form }) => x.species.has(form.sp)).map(({ form }) => form.id) }))
        .filter((x) => x.common.length > 0)
      if (withTeam.length) {
        const mates = [...new Set(withTeam.flatMap((x) => x.common))]
        const tags = new Map<string, number>()
        for (const x of withTeam) for (const tag of x.t.tags) if (tag !== 'gimmick') tags.set(tag, (tags.get(tag) ?? 0) + 1)
        const archetypes = [...tags].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([tag]) => tagLabel(tag))
        const certified = withTeam.filter((x) => x.t.certified).length
        add(
          'community',
          Math.min(4, withTeam.reduce((a, x) => a + x.common.length * (x.t.certified ? 1.5 : 0.8), 0)),
          `Avec ${list(mates.map(names.pokemon))} dans ${withTeam.length} équipe${withTeam.length > 1 ? 's' : ''} publiée${withTeam.length > 1 ? 's' : ''} sur Coup Critique${certified ? ` (dont ${certified} certifiée${certified > 1 ? 's' : ''})` : ''}${archetypes.length ? ` · ${archetypes.join(', ')}` : ''}`,
        )
      }
    }

    // Popularité
    if (lag && fr) add('usage', fr.usage * 4, `Dans ${pctFr(fr.usage)} des équipes de tournoi ${fresh!.regulation} (${fresh!.teams} équipes analysées)`)
    else if (ranked0)
      add('usage', ranked0.usage * (lag ? 2 : 4), ranked0.usage >= 0.01 ? `Joué dans ${pctFr(ranked0.usage)} des équipes classées${ranked}` : `Rare dans les combats classés${lag ? ` du règlement ${meta.statsRegulation}` : ''}`)
    if (lag && !fr && ranked0) {
      const otherForm = fresh!.pokemon.some((x) => speciesOf(x.id) === p.sp)
      add('warning', -0.5, otherForm ? `Cette forme n’est pas encore jouée dans les tournois ${fresh!.regulation} : set du règlement ${meta.statsRegulation}` : `Pas encore vu dans les tournois ${fresh!.regulation} : suggestion fondée sur le règlement ${meta.statsRegulation}`)
    }
    if (newcomers?.has(cid)) add('usage', 0.5, `Nouveau au règlement ${fresh?.regulation ?? 'en vigueur'}`)

    // Méga : une seule par combat
    if (p.kind === 'mega' && megaCount >= 2) add('warning', -1, `Déjà ${megaCount} Méga-Évolutions dans l’équipe : une seule par combat`)

    const by = Object.fromEntries(Object.keys(KIND_LABEL).map((k) => [k, 0])) as Record<ReasonKind, number>
    for (const r of reasons) by[r.kind] += r.points
    const score = reasons.reduce((a, r) => a + r.points, 0)
    // Sans lien avec l'équipe, seule la popularité compte : écarté s'il reste un critère positif ailleurs
    if (members.length && reasons.every((r) => r.kind === 'usage' || r.kind === 'warning')) continue
    partners.push({ id: cid, score, reasons: reasons.filter((r) => r.points !== 0).sort((a, b) => Math.abs(b.points) - Math.abs(a.points)), by, cover, set: e, source, ccSets: ccSetsOf(cid) })
  }
  partners.sort((a, b) => b.score - a.score)
  // Une seule forme par espèce (Méga ou non) : la mieux notée
  const seen = new Set<number>()
  const unique = partners.filter((x) => {
    const sp = speciesOf(x.id)!
    return !seen.has(sp) && !!seen.add(sp)
  })

  // ---- Duos à ajouter ensemble
  const combos: Combo[] = []
  const pool = unique.slice(0, 16)
  for (let i = 0; i < pool.length; i++)
    for (let j = i + 1; j < pool.length; j++) {
      const a = pool[i]
      const b = pool[j]
      // Parts de partenaires : tournois du règlement en vigueur si les statistiques classées sont en retard
      const share = (x: number, y: number) => {
        const src = lag ? freshOf(x) : (meta.pokemon.find((m) => m.id === x) ?? freshOf(x))
        return src?.teammates.find(([id]) => speciesOf(id) === speciesOf(y))?.[1] ?? 0
      }
      const ab = share(a.id, b.id)
      const ba = share(b.id, a.id)
      const together = tournamentTeams.filter((x) => x.species.has(speciesOf(a.id)) && x.species.has(speciesOf(b.id)))
      if (Math.max(ab, ba) < 0.15 && together.length < 2) continue
      const reasons: string[] = []
      if (Math.max(ab, ba) >= 0.15)
        reasons.push(
          `${ab >= ba ? `${pctFr(ab)} des équipes de ${names.pokemon(a.id)} jouent aussi ${names.pokemon(b.id)}` : `${pctFr(ba)} des équipes de ${names.pokemon(b.id)} jouent aussi ${names.pokemon(a.id)}`}${lag ? ` (tournois ${fresh!.regulation})` : ''}`,
        )
      if (together.length) reasons.push(`Ensemble dans ${together.length} équipe${together.length > 1 ? 's' : ''} de tournoi (meilleur classement : ${placingFr(Math.min(...together.map((x) => x.team.placing)))})`)
      // Ce que le duo apporte, sans doublon
      // Faiblesses partagées couvertes par l'un ou l'autre (immunité prioritaire), puis rôles, stratégies, menaces
      const brings = new Set<string>()
      const immune = shared.filter((d) => a.cover[d.attack] === 0 || b.cover[d.attack] === 0).map((d) => names.type(d.attack))
      const resist = shared.filter((d) => !immune.includes(names.type(d.attack)) && Math.min(a.cover[d.attack], b.cover[d.attack]) < 1).map((d) => names.type(d.attack))
      if (immune.length) brings.add(`Immunité à ${list(immune)}`)
      if (resist.length) brings.add(`Résistance à ${list(resist)}`)
      for (const [x, other] of [
        [a, b],
        [b, a],
      ] as const)
        for (const r of x.reasons)
          // « Touche X » n'a pas de sens quand X est l'autre moitié du duo
          if (r.points > 0 && r.short && r.kind !== 'defense' && !(r.kind === 'offense' && r.short.includes(names.pokemon(other.id)))) brings.add(r.short)
      if (brings.size) reasons.push(`À eux deux : ${[...brings].slice(0, 5).join(' · ')}`)
      combos.push({ ids: [a.id, b.id], score: a.score + b.score + Math.max(ab, ba) * 8 + Math.min(4, together.length), reasons })
    }
  combos.sort((x, y) => y.score - x.score)

  // ---- Équipes de tournoi qui partagent le plus de Pokémon avec l'équipe
  const similar: SimilarTeam[] = members.length
    ? tournamentTeams
        .map(({ t, team, species }) => ({ t, team, common: [...present].filter((s) => species.has(s)).length }))
        .filter((x) => x.common >= Math.min(2, members.length))
        .sort((a, b) => b.common - a.common || a.team.placing - b.team.placing)
        .slice(0, 3)
        .map(({ t, team }) => ({
          tournament: t.id,
          tournamentName: t.name,
          placing: team.placing,
          player: team.player,
          players: t.players,
          shared: team.members.filter((x) => present.has(speciesOf(x.p))).map((x) => x.p),
          others: team.members.filter((x) => !present.has(speciesOf(x.p))).map((x) => x.p),
        }))
    : []

  return {
    diagnosis: {
      sharedWeak: shared.map((d) => d.attack),
      threats,
      missingRoles: missingRoles.map((r) => r.label),
      strategies: teamStrategies.map(({ s, setters }) => ({ label: s.label, setters })),
    },
    partners: unique.slice(0, limit),
    combos: combos.slice(0, 4),
    similar,
    // Équipes Coup Critique : au moins 2 Pokémon en commun (1 si l'équipe n'en a qu'un), certifiées et favorites d'abord
    similarCC: members.length
      ? ccTeams
          .map((team) => ({ team, shared: team.members.filter((x) => present.has(speciesOf(x.p))).map((x) => x.p) }))
          .filter((x) => x.shared.length >= Math.min(2, members.length))
          .sort((a, b) => b.shared.length - a.shared.length || Number(b.team.certified) - Number(a.team.certified) || b.team.favorites - a.team.favorites || b.team.date.localeCompare(a.team.date))
          .slice(0, 4)
          .map((x) => ({ ...x, others: x.team.members.filter((m) => !present.has(speciesOf(m.p))).map((m) => m.p) }))
      : [],
  }
}
