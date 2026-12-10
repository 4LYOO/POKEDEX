/**
 * Méta compétitive de Pokémon Champions, figée dans data/meta/champions.json (versionné) :
 * - statistiques d'utilisation de Pokémon Showdown publiées par Smogon (www.smogon.com/stats), mois figé dans
 *   data/source.json : double (VGC, 4 sur 6) et simple (BSS, 3 sur 6), joueurs classés au-dessus du seuil ;
 * - équipes des tournois en ligne publiées par Limitless (API publique play.limitlesstcg.com/api).
 *
 * L'appli ne contacte jamais ces sites : elle lit l'instantané copié dans public/data/meta/ par build-data.
 * Usage : node scripts/build-meta.ts   (après npm run data:json, qui fournit les noms et identifiants)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = process.cwd()
const SOURCE = JSON.parse(readFileSync(join(ROOT, 'data/source.json'), 'utf8'))
const CACHE = join(ROOT, '.cache/meta')
const OUT = join(ROOT, 'data/meta/champions.json')
const PUB = join(ROOT, 'public/data')

/** Formats suivis ; identifiants Smogon d'après le règlement (« M-D » → gen9championsvgc2026regmd). */
const FORMATS = [
  { key: 'doubles', label: 'Double', detail: 'VGC · 6 inscrits, 4 choisis', smogon: (reg: string) => `gen9championsvgc2026reg${toId(reg)}`, limitless: true },
  { key: 'singles', label: 'Simple', detail: 'BSS · 6 inscrits, 3 choisis', smogon: (reg: string) => `gen9championsbssreg${toId(reg)}`, limitless: false },
] as const

const TOP_POKEMON = 150
const TOP_ENTRIES = 8
const TOURNAMENT_DAYS = 45
const TOURNAMENT_MIN_PLAYERS = 48
const TOURNAMENT_MAX = 14
const TEAMS_PER_TOURNAMENT = 16
/** Statistiques du règlement en vigueur tirées de toutes les équipes publiées (tournois d'au moins 16 joueurs) */
const FRESH_MIN_PLAYERS = 16
const FRESH_MAX_TOURNAMENTS = 120
const FRESH_MIN_TEAMS = 3

export const toId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

// ---------------------------------------------------------------- Correspondance des noms

type Named = { id: number; n: { en: string } }
type CorePokemon = { id: number; key: string; sp: number; def?: boolean }

/** Noms propres à un site → clé PokéAPI (formes sans variété distincte : forme de base). */
const ALIAS: Record<string, string> = {
  greninjabond: 'greninja-battle-bond',
  sinistchamasterpiece: 'sinistcha',
  poltchageistartisan: 'poltchageist',
}

export function pokemonResolver(pokemon: CorePokemon[], species: { id: number; n: { en: string } }[]) {
  const byKey = new Map(pokemon.map((p) => [toId(p.key), p.id]))
  const defaultOf = new Map(pokemon.filter((p) => p.def).map((p) => [p.sp, p.id]))
  const speciesByName = new Map(species.map((s) => [toId(s.n.en), s.id]))
  const keys = [...byKey.keys()]
  return (raw: string): number | null => {
    const name = ALIAS[toId(raw)] ?? raw
    // « Indeedee-F », « indeedee-f », « Indeedee ♀ » → indeedee-female
    const full = toId(
      name
        .replace(/\s*♀$/, '-Female')
        .replace(/\s*♂$/, '-Male')
        .replace(/-f(?=-|$)/i, '-Female')
        .replace(/-m(?=-|$)/i, '-Male'),
    )
    if (byKey.has(full)) return byKey.get(full)!
    const prefixed = keys.filter((k) => k.startsWith(full))
    if (prefixed.length === 1) return byKey.get(prefixed[0])!
    // Espèce sans forme précisée (« Lycanroc », « Basculegion ») : variété par défaut
    const sp = speciesByName.get(full)
    return sp ? (defaultOf.get(sp) ?? null) : null
  }
}

/** « charizardite-y » tenu par Dracaufeu → Méga-Dracaufeu Y (suffixes X, Y, Z) ; null si l'objet n'est pas sa Méga-Gemme. */
export function megaResolver(pokemon: (CorePokemon & { kind?: string })[], items: { id: number; key: string; cat?: string }[]) {
  const itemKey = new Map(items.filter((i) => i.cat === 'mega-stones').map((i) => [i.id, i.key]))
  return (id: number, item: number): number | null => {
    const key = itemKey.get(item)
    const p = pokemon.find((x) => x.id === id)
    if (!key || !p) return null
    const megas = pokemon.filter((x) => x.sp === p.sp && x.kind === 'mega')
    // La gemme doit être celle de l'espèce : « garchompite » ↔ « garchomp-mega » (4 premières lettres)
    const stem = key.replace(/-[xyz]$/, '').replace(/ite$/, '')
    if (!megas.length || !megas.some((x) => x.key.slice(0, 4) === stem.slice(0, 4))) return null
    const suffix = key.match(/-([xyz])$/)?.[1]
    const pick = suffix ? megas.find((x) => x.key.endsWith(`-${suffix}`)) : megas.find((x) => !/-[xyz]$/.test(x.key))
    return (pick ?? null)?.id ?? null
  }
}

export const nameIndex = (list: Named[]) => {
  const m = new Map(list.map((x) => [toId(x.n.en), x.id]))
  return (name: string) => m.get(toId(name)) ?? null
}

// ---------------------------------------------------------------- Téléchargement (avec cache local)

async function getJson<T>(url: string, cacheName: string, maxAgeHours = 12): Promise<T> {
  const file = join(CACHE, cacheName)
  if (existsSync(file)) {
    const { at, data } = JSON.parse(readFileSync(file, 'utf8'))
    if (Date.now() - at < maxAgeHours * 3600e3) return data
  }
  const res = await fetch(url, { headers: { 'User-Agent': 'pokedex-pwa-build (data snapshot)' } })
  if (!res.ok) throw new Error(`${url} : HTTP ${res.status}`)
  const data = (await res.json()) as T
  mkdirSync(CACHE, { recursive: true })
  writeFileSync(file, JSON.stringify({ at: Date.now(), data }))
  return data
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// ---------------------------------------------------------------- Smogon

type Chaos = {
  info: { metagame: string; cutoff: number; 'number of battles': number }
  data: Record<string, { usage: number; Abilities: Record<string, number>; Items: Record<string, number>; Moves: Record<string, number>; Spreads: Record<string, number>; Teammates: Record<string, number>; 'Checks and Counters': Record<string, number[]> }>
}

export type MetaPokemon = {
  id: number
  usage: number
  items: [number, number][]
  abilities: [number, number][]
  moves: [number, number][]
  spreads: [number, number[], number][] // [nature, points de stats, part]
  teammates: [number, number][]
  counters: [number, number][]
}

/** Parts (0-1) des entrées principales d'un champ de Smogon, rapportées au total du Pokémon. */
export function topShares<K>(field: Record<string, number>, total: number, resolve: (k: string) => K | null, n = TOP_ENTRIES): [K, number][] {
  return Object.entries(field)
    .sort((a, b) => b[1] - a[1])
    .map(([k, v]) => [resolve(k), Math.round((v / total) * 1000) / 1000] as [K | null, number])
    .filter((x): x is [K, number] => x[0] !== null && x[1] >= 0.005)
    .slice(0, n)
}

function smogonFormat(chaos: Chaos, r: Resolvers) {
  const list: MetaPokemon[] = []
  for (const [name, d] of Object.entries(chaos.data).sort((a, b) => b[1].usage - a[1].usage)) {
    if (list.length >= TOP_POKEMON) break
    const id = r.pokemon(name)
    if (!id) {
      r.unknown.add(`Pokémon ${name}`)
      continue
    }
    const total = Object.values(d.Abilities).reduce((a, b) => a + b, 0) || 1
    list.push({
      id,
      usage: Math.round(d.usage * 10000) / 10000,
      items: topShares(d.Items, total, (k) => (k === 'nothing' ? null : r.item(k))),
      abilities: topShares(d.Abilities, total, r.ability, 4),
      moves: topShares(d.Moves, total, (k) => (k === '' ? null : r.move(k)), 12),
      spreads: Object.entries(d.Spreads)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 6)
        .map(([k, v]) => {
          const [nature, sp] = k.split(':')
          return [r.nature(nature), sp.split('/').map(Number), Math.round((v / total) * 1000) / 1000] as [number | null, number[], number]
        })
        .filter((x): x is [number, number[], number] => x[0] !== null),
      teammates: topShares(d.Teammates, total, r.pokemon, 10),
      counters: Object.entries(d['Checks and Counters'] ?? {})
        .sort((a, b) => b[1][1] - a[1][1])
        .map(([k, v]) => [r.pokemon(k), Math.round(v[1] * 1000) / 1000] as [number | null, number])
        .filter((x): x is [number, number] => x[0] !== null)
        .slice(0, 8),
    })
  }
  return list
}

// ---------------------------------------------------------------- Limitless

type LTournament = { id: string; name: string; date: string; players: number; format: string }
type LStanding = {
  name: string
  country?: string
  placing: number | null
  record: { wins: number; losses: number; ties: number }
  decklist?: { id: string; name: string; item?: string; ability?: string; attacks?: string[]; nature?: string }[]
}

export type MetaMember = { p: number; item: number | null; ability: number | null; moves: number[]; nature: number | null }
export type MetaTeam = { placing: number; player: string; country: string | null; record: [number, number, number]; members: MetaMember[] }
export type MetaTournament = { id: string; name: string; date: string; players: number; format: string; teams: MetaTeam[] }

/**
 * Tournois Limitless du règlement en vigueur : Limitless range parfois un nouveau règlement sous l'ancien code de format
 * (« M-C » pour des tournois « REG M-D ») ; on interroge donc les deux codes, puis on garde les tournois joués pendant la
 * période du règlement (data/source.json), en écartant ceux dont le nom annonce un autre règlement.
 */
async function limitless(
  reg: { key: string; from?: string },
  previous: string | undefined,
  r: Resolvers,
): Promise<{ shown: MetaTournament[]; fresh: FreshStats }> {
  const codes = [reg.key, previous].filter((x): x is string => !!x)
  const lists = await Promise.all(codes.map((c) => getJson<LTournament[]>(`https://play.limitlesstcg.com/api/tournaments?game=VGC&format=${c}&limit=500`, `limitless-${c}.json`)))
  const since = Math.max(Date.now() - TOURNAMENT_DAYS * 86400e3, reg.from ? Date.parse(reg.from) : 0)
  const letter = reg.key.slice(-1)
  const otherReg = (name: string) => [...name.toUpperCase().matchAll(/\bM-?([A-Z])\b|REG(?:ULATION)?\s*M?-?([A-Z])\b/g)].some((m) => (m[1] ?? m[2]) !== letter)
  const seen = new Set<string>()
  const inReg = lists
    .flat()
    .filter((t) => !seen.has(t.id) && seen.add(t.id))
    .filter((t) => Date.parse(t.date) >= since && Date.parse(t.date) <= Date.now() && (t.format === reg.key || !otherReg(t.name)))
  const shownIds = new Set(
    inReg
      .filter((t) => t.players >= TOURNAMENT_MIN_PLAYERS)
      .sort((a, b) => b.players - a.players)
      .slice(0, TOURNAMENT_MAX)
      .map((t) => t.id),
  )
  const all = inReg
    .filter((t) => t.players >= FRESH_MIN_PLAYERS)
    .sort((a, b) => b.players - a.players)
    .slice(0, FRESH_MAX_TOURNAMENTS)
    .sort((a, b) => Date.parse(b.date) - Date.parse(a.date))

  const shown: MetaTournament[] = []
  const teamsAll: MetaMember[][] = []
  let tournaments = 0
  for (const t of all) {
    // Résultats d'un tournoi récent (moins de 3 jours) relus chaque jour : il pouvait être en cours
    const recent = Date.now() - Date.parse(t.date) < 3 * 86400e3
    const standings = await getJson<LStanding[]>(`https://play.limitlesstcg.com/api/tournaments/${t.id}/standings`, `limitless-${t.id}.json`, recent ? 24 : 24 * 365)
    await sleep(300)
    const teams = standings
      .filter((s) => s.placing && s.decklist?.length)
      .sort((a, b) => a.placing! - b.placing!)
      .map((s) => ({
        placing: s.placing!,
        player: s.name,
        country: s.country ?? null,
        record: [s.record.wins, s.record.losses, s.record.ties] as [number, number, number],
        members: s.decklist!.map((m) => {
          // L'identifiant de Limitless (« indeedee-f ») est plus sûr que le nom affiché (« Indeedee ♀ »)
          const p = r.pokemon(m.id) ?? r.pokemon(m.name)
          if (!p) r.unknown.add(`Pokémon ${m.name}`)
          return {
            p: p ?? 0,
            item: m.item ? r.item(m.item) : null,
            ability: m.ability ? r.ability(m.ability) : null,
            moves: (m.attacks ?? []).map((a) => r.move(a)).filter((x): x is number => x !== null),
            nature: m.nature ? r.nature(m.nature) : null,
          }
        }),
      }))
      .filter((team) => team.members.length >= 4 && team.members.every((m) => m.p))
    if (!teams.length) continue
    tournaments++
    teamsAll.push(...teams.map((x) => x.members))
    if (shownIds.has(t.id)) shown.push({ id: t.id, name: t.name, date: t.date.slice(0, 10), players: t.players, format: reg.key, teams: teams.slice(0, TEAMS_PER_TOURNAMENT) })
  }
  return { shown, fresh: { regulation: reg.key, tournaments, teams: teamsAll.length, pokemon: teamStats(teamsAll, r) } }
}

export type FreshPokemon = MetaPokemon & { n: number }
export type FreshStats = { regulation: string; tournaments: number; teams: number; pokemon: FreshPokemon[] }

/**
 * Statistiques d'équipes de tournoi, au format de Smogon : part des équipes (usage), objets, talents, attaques et
 * partenaires rapportés au nombre d'équipes du Pokémon (`n`). La Méga-Gemme tenue désigne la forme Méga.
 */
export function teamStats(teams: MetaMember[][], r: Pick<Resolvers, 'mega'>): FreshPokemon[] {
  type Acc = { n: number; items: Map<number, number>; abilities: Map<number, number>; moves: Map<number, number>; natures: Map<number, number>; mates: Map<number, number> }
  const acc = new Map<number, Acc>()
  const bump = (m: Map<number, number>, k: number | null) => k !== null && m.set(k, (m.get(k) ?? 0) + 1)
  for (const team of teams) {
    const ids = team.map((m) => (m.item ? (r.mega(m.p, m.item) ?? m.p) : m.p))
    team.forEach((m, i) => {
      const a = acc.get(ids[i]) ?? { n: 0, items: new Map(), abilities: new Map(), moves: new Map(), natures: new Map(), mates: new Map() }
      a.n++
      bump(a.items, m.item)
      bump(a.abilities, m.ability)
      bump(a.natures, m.nature)
      for (const mv of new Set(m.moves)) bump(a.moves, mv)
      for (const o of new Set(ids)) if (o !== ids[i]) bump(a.mates, o)
      acc.set(ids[i], a)
    })
  }
  const top = (m: Map<number, number>, n: number, k: number): [number, number][] =>
    [...m]
      .sort((x, y) => y[1] - x[1])
      .slice(0, k)
      .map(([id, c]) => [id, Math.round((c / n) * 1000) / 1000])
  return [...acc]
    .filter(([, a]) => a.n >= FRESH_MIN_TEAMS)
    .sort((x, y) => y[1].n - x[1].n)
    .slice(0, TOP_POKEMON)
    .map(([id, a]) => ({
      id,
      n: a.n,
      usage: Math.round((a.n / teams.length) * 10000) / 10000,
      items: top(a.items, a.n, TOP_ENTRIES),
      abilities: top(a.abilities, a.n, 4),
      moves: top(a.moves, a.n, 12),
      // Limitless ne publie pas les points de stats : nature seule
      spreads: [],
      natures: top(a.natures, a.n, 3),
      teammates: top(a.mates, a.n, 10),
      counters: [],
    }))
}

// ---------------------------------------------------------------- Assemblage

type Resolvers = {
  pokemon: (n: string) => number | null
  item: (n: string) => number | null
  ability: (n: string) => number | null
  move: (n: string) => number | null
  nature: (n: string) => number | null
  /** Forme Méga désignée par une Méga-Gemme tenue (sinon null) */
  mega: (pokemon: number, item: number) => number | null
  unknown: Set<string>
}

async function main() {
  const read = (f: string) => JSON.parse(readFileSync(join(PUB, f), 'utf8'))
  if (!existsSync(join(PUB, 'core.json'))) throw new Error('Lancer d’abord « npm run data:json ».')
  const core = read('core.json')
  const r: Resolvers = {
    pokemon: pokemonResolver(core.pokemon, core.species),
    item: nameIndex(read('items.json')),
    ability: nameIndex(read('abilities.json')),
    move: nameIndex(read('moves.json')),
    nature: nameIndex(core.natures),
    mega: megaResolver(core.pokemon, read('items.json')),
    unknown: new Set(),
  }
  // Règlements connus (le plus récent d'abord), d'après public/data/champions.json (Showdown)
  const regs: { key: string; from?: string }[] = read('champions.json').regulations
  const cutoff: number = SOURCE.smogonStats.cutoff
  let month: string = SOURCE.smogonStats.month
  let statsReg: string = SOURCE.smogonStats.regulation ?? 'M-C'
  if (process.argv.includes('--auto')) {
    // Dernier mois publié par Smogon contenant le règlement le plus récent possible
    const index = await fetch('https://www.smogon.com/stats/').then((res) => res.text())
    const months = [...index.matchAll(/href="(\d{4}-\d{2})\/"/g)].map((m) => m[1]).sort().reverse().slice(0, 3)
    found: for (const reg of regs)
      for (const m of months) {
        const list = await fetch(`https://www.smogon.com/stats/${m}/chaos/`).then((res) => (res.ok ? res.text() : ''))
        if (list.includes(`${FORMATS[0].smogon(reg.key)}-${cutoff}.json`)) {
          month = m
          statsReg = reg.key
          break found
        }
      }
    SOURCE.smogonStats = { ...SOURCE.smogonStats, month, regulation: statsReg }
    writeFileSync(join(ROOT, 'data/source.json'), JSON.stringify(SOURCE, null, 2) + '\n')
    console.log(`  Statistiques Smogon retenues : ${month}, règlement ${statsReg}`)
  }
  const current = regs[0]
  const formats = []
  for (const f of FORMATS) {
    const chaos = await getJson<Chaos>(`https://www.smogon.com/stats/${month}/chaos/${f.smogon(statsReg)}-${cutoff}.json`, `${month}-${f.smogon(statsReg)}-${cutoff}.json`, 24 * 365)
    const lim = f.limitless && current ? await limitless(current, regs[1]?.key, r) : null
    const tournaments = lim?.shown ?? []
    formats.push({
      key: f.key,
      label: f.label,
      detail: f.detail,
      battles: chaos.info['number of battles'],
      pokemon: smogonFormat(chaos, r),
      ...(lim ? { fresh: lim.fresh } : {}),
      tournaments,
    })
    console.log(`  ${f.label} : ${formats.at(-1)!.pokemon.length} Pokémon, ${tournaments.length} tournois affichés${lim ? ` ; ${lim.fresh.regulation} : ${lim.fresh.teams} équipes de ${lim.fresh.tournaments} tournois, ${lim.fresh.pokemon.length} Pokémon` : ''}`)
  }
  const data = {
    updatedAt: new Date().toISOString(),
    sources: {
      smogon: { month, cutoff, regulation: statsReg },
      limitless: { days: TOURNAMENT_DAYS, minPlayers: TOURNAMENT_MIN_PLAYERS, regulation: current?.key ?? null, since: current?.from ?? null },
    },
    formats,
    unknown: [...r.unknown].sort(),
  }
  mkdirSync(join(ROOT, 'data/meta'), { recursive: true })
  writeFileSync(OUT, JSON.stringify(data))
  console.log(`Méta Champions : data/meta/champions.json (${Math.round(JSON.stringify(data).length / 1024)} Ko)${r.unknown.size ? ` — non reconnus : ${[...r.unknown].join(', ')}` : ''}`)
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
