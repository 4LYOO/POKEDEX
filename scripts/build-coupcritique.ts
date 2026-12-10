/**
 * Coup Critique (www.coupcritique.fr, communauté stratégique française) pour Pokémon Champions → data/meta/coupcritique.json
 *
 * Lit les pages publiques (robots.txt : équipes et Pokémon autorisés) et les données structurées qu'elles embarquent
 * (charge utile Next.js), une page par seconde, avec cache dans .cache/cc. Ne garde que des données de jeu :
 * - équipes publiées des tiers Champions du règlement en vigueur (Pokémon, objets, talents, natures, attaques, points de
 *   stats, archétypes, certification, favoris, titre et pseudonyme de l'auteur pour l'attribution) ;
 * - sets stratégiques Champions des Pokémon joués (nom du rôle, options classées, points de stats).
 * Les textes rédigés (descriptions, analyses, commentaires) ne sont pas repris : l'appli renvoie vers la page d'origine.
 * Usage : npm run coupcritique (après npm run meta)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { nameIndex, pokemonResolver } from './build-meta.ts'

const ROOT = process.cwd()
const SITE = 'https://www.coupcritique.fr'
const CACHE = join(ROOT, '.cache/cc')
const OUT = join(ROOT, 'data/meta/coupcritique.json')
const PUB = join(ROOT, 'public/data')
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

// ---------------------------------------------------------------- Lecture des pages

/** Charge utile Next.js (self.__next_f.push) d'une page, décodée en texte. */
export function nextPayload(html: string): string {
  return [...html.matchAll(/self\.__next_f\.push\(\[1,"((?:[^"\\]|\\.)*)"\]\)/g)].map((m) => JSON.parse(`"${m[1]}"`)).join('')
}

/** Premier objet JSON qui suit `marker` dans la charge utile (marker inclus s'il commence l'objet). */
export function jsonAfter(payload: string, marker: string, from = 0): unknown {
  const i = payload.indexOf(marker, from)
  if (i < 0) return undefined
  const start = marker.startsWith('{') ? i : i + marker.length
  // Lecture équilibrée des accolades et crochets, chaînes comprises
  let depth = 0
  let inStr = false
  for (let k = start; k < payload.length; k++) {
    const c = payload[k]
    if (inStr) {
      if (c === '\\') k++
      else if (c === '"') inStr = false
    } else if (c === '"') inStr = true
    else if (c === '{' || c === '[') depth++
    else if (c === '}' || c === ']') {
      depth--
      if (depth === 0) return JSON.parse(payload.slice(start, k + 1))
    }
  }
  return undefined
}

async function page(path: string, cacheName: string, maxAgeHours: number): Promise<string> {
  const file = join(CACHE, cacheName)
  if (existsSync(file)) {
    const { at, payload } = JSON.parse(readFileSync(file, 'utf8'))
    if (Date.now() - at < maxAgeHours * 3600e3) return payload
  }
  const res = await fetch(SITE + path, { headers: { 'User-Agent': 'pokedex-pwa-build (data snapshot)' } })
  if (!res.ok) throw new Error(`${path} : HTTP ${res.status}`)
  const payload = nextPayload(await res.text())
  mkdirSync(CACHE, { recursive: true })
  writeFileSync(file, JSON.stringify({ at: Date.now(), payload }))
  await sleep(1000)
  return payload
}

// ---------------------------------------------------------------- Types de Coup Critique (champs utilisés)

type CCNamed = { id: number; name: string; nom?: string }
type CCInstance = {
  pokemon: CCNamed
  item: CCNamed | null
  ability: CCNamed | null
  nature: CCNamed | null
  move_1: CCNamed | null
  move_2: CCNamed | null
  move_3: CCNamed | null
  move_4: CCNamed | null
} & Record<`${'hp' | 'atk' | 'def' | 'spa' | 'spd' | 'spe'}_ev`, number | null>
type CCTier = { id: number; name: string; isDouble: boolean | null; champions: boolean }
type CCTeam = {
  id: number
  name: string
  user: { username: string }
  tier: CCTier
  tags: { name: string; shortName: string | null }[]
  certified: boolean | null
  countEnjoyers: number
  date_creation?: string
  update_date?: string | null
} & Record<`pkm_inst_${1 | 2 | 3 | 4 | 5 | 6}`, CCInstance | null>
type CCSet = {
  id: number
  name: string
  tier: CCTier
  instance: CCInstance
  items_set: { item: CCNamed; rank: number }[]
  abilities_set: { ability: CCNamed; rank: number }[]
  natures_set: { nature: CCNamed; rank: number }[]
  moves_set_1: { move: CCNamed; rank: number }[]
  moves_set_2: { move: CCNamed; rank: number }[]
  moves_set_3: { move: CCNamed; rank: number }[]
  moves_set_4: { move: CCNamed; rank: number }[]
  date_creation: string
  update_date: string | null
}

// ---------------------------------------------------------------- Sortie

export type CCMember = { p: number; item: number | null; ability: number | null; nature: number | null; moves: number[]; sp: number[] }
export type CCTeamOut = {
  id: number
  name: string
  author: string
  date: string
  format: 'doubles' | 'singles'
  regulation: string
  tags: string[]
  certified: boolean
  favorites: number
  members: CCMember[]
}
export type CCSetOut = {
  id: number
  cc: number
  pokemon: number
  name: string
  format: 'doubles' | 'singles'
  regulation: string
  items: number[]
  abilities: number[]
  natures: number[]
  moves: number[][]
  sp: number[]
  date: string
}

const STATS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'] as const
const regulationOf = (tier: CCTier) => tier.name.match(/Règlement ([A-Z]-[A-Z])/)?.[1] ?? null
const formatOf = (tier: CCTier): 'doubles' | 'singles' => (tier.isDouble || /Duo/.test(tier.name) ? 'doubles' : 'singles')

type Resolvers = { pokemon: (n: string) => number | null; item: (n: string) => number | null; ability: (n: string) => number | null; move: (n: string) => number | null; nature: (n: string) => number | null; unknown: Set<string> }

export function memberOf(inst: CCInstance, r: Resolvers): CCMember | null {
  const p = r.pokemon(inst.pokemon.name)
  if (!p) {
    r.unknown.add(`Pokémon ${inst.pokemon.name}`)
    return null
  }
  const named = (x: CCNamed | null, f: (n: string) => number | null, kind: string) => {
    if (!x) return null
    const id = f(x.name)
    if (id === null) r.unknown.add(`${kind} ${x.name}`)
    return id
  }
  return {
    p,
    item: named(inst.item, r.item, 'Objet'),
    ability: named(inst.ability, r.ability, 'Talent'),
    nature: named(inst.nature, r.nature, 'Nature'),
    moves: [inst.move_1, inst.move_2, inst.move_3, inst.move_4].map((m) => named(m, r.move, 'Attaque')).filter((x): x is number => x !== null),
    sp: STATS.map((s) => inst[`${s}_ev`] ?? 0),
  }
}

async function main() {
  const read = (f: string) => JSON.parse(readFileSync(join(PUB, f), 'utf8'))
  if (!existsSync(join(PUB, 'champions.json'))) throw new Error('Lancer d’abord « npm run data:json ».')
  const core = read('core.json')
  const r: Resolvers = {
    pokemon: pokemonResolver(core.pokemon, core.species),
    item: nameIndex(read('items.json')),
    ability: nameIndex(read('abilities.json')),
    move: nameIndex(read('moves.json')),
    nature: nameIndex(core.natures),
    unknown: new Set(),
  }
  const champions = read('champions.json')
  const current: string = champions.regulations[0].key
  const allowed = new Set<number>(champions.regulations[0].pokemon)

  // ---- Tiers Champions du règlement en vigueur (d'après le filtre de la liste d'équipes)
  const list = await page('/entity/teams', 'teams.json', 12)
  const tiers = new Map<number, CCTier>()
  for (const m of list.matchAll(/\{"id":(\d+),"name":"Champions (?:Duo|Solo) Règlement [A-Z]-[A-Z]"/g)) {
    const t = jsonAfter(list, m[0], m.index) as CCTier
    if (t?.champions !== false) tiers.set(t.id, t)
  }
  const currentTiers = [...tiers.values()].filter((t) => regulationOf(t) === current)
  if (!currentTiers.length) console.log(`  Coup Critique : pas encore de tier pour le règlement ${current}`)

  // ---- Équipes publiées
  const teams: CCTeamOut[] = []
  for (const tier of currentTiers) {
    const ids = new Set<number>()
    for (let n = 1; n <= 20; n++) {
      const payload = await page(`/entity/teams?tier=${tier.id}&page=${n}`, `teams-${tier.id}-${n}.json`, 12)
      for (const m of payload.matchAll(/"id":(\d+),"user":\{"id"/g)) ids.add(Number(m[1]))
      const pages = Number(payload.match(/"nbPages":(\d+)/)?.[1] ?? 1)
      if (n >= pages) break
    }
    for (const id of ids) {
      const payload = await page(`/entity/teams/${id}`, `team-${id}.json`, 24 * 6)
      const t = jsonAfter(payload, `{"id":${id},"user":`) as CCTeam | undefined
      if (!t || t.tier.id !== tier.id) continue
      const members = ([1, 2, 3, 4, 5, 6] as const).map((k) => t[`pkm_inst_${k}`]).filter((x): x is CCInstance => !!x).map((x) => memberOf(x, r))
      if (members.some((x) => !x) || members.length < 4) continue
      teams.push({
        id,
        name: t.name.trim().slice(0, 80),
        author: t.user.username,
        date: (t.update_date ?? t.date_creation ?? '').slice(0, 10),
        format: formatOf(tier),
        regulation: current,
        tags: t.tags.map((x) => x.shortName ?? x.name),
        certified: !!t.certified,
        favorites: t.countEnjoyers ?? 0,
        members: members as CCMember[],
      })
    }
  }

  // ---- Sets stratégiques des Pokémon joués (méta Smogon et tournois) et autorisés
  const meta = JSON.parse(readFileSync(join(ROOT, 'data/meta/champions.json'), 'utf8'))
  const played = new Set<number>()
  for (const f of meta.formats) for (const p of [...f.pokemon, ...(f.fresh?.pokemon ?? [])]) if (allowed.has(p.id)) played.add(p.id)
  for (const t of teams) for (const m of t.members) played.add(m.p)
  // Identifiants Coup Critique des Pokémon (liste du tier) ; formes Méga rattachées à leur page de base
  const tierPage = currentTiers[0] ? await page(`/entity/tiers/${currentTiers[0].id}`, `tier-${currentTiers[0].id}.json`, 24 * 6) : ''
  const ccIds = new Map<number, number>()
  for (const m of tierPage.matchAll(/\{"id":(\d+),"pokedex":\d+,"name":"([^"]+)"/g)) {
    const id = r.pokemon(m[2])
    if (id !== null && !ccIds.has(id)) ccIds.set(id, Number(m[1]))
  }
  const baseOf = (id: number) => {
    const p = core.pokemon.find((x: { id: number }) => x.id === id)
    return p?.kind === 'mega' ? core.pokemon.find((x: { sp: number; def?: boolean }) => x.sp === p.sp && x.def)?.id : id
  }
  const pages = new Set<number>()
  for (const id of played) {
    const cc = ccIds.get(id) ?? ccIds.get(baseOf(id))
    if (cc) pages.add(cc)
  }
  const sets: CCSetOut[] = []
  for (const cc of pages) {
    const payload = await page(`/entity/pokemons/${cc}`, `pokemon-${cc}.json`, 24 * 6)
    const list = (jsonAfter(payload, '"pokemonSets":') as CCSet[] | undefined) ?? []
    for (const s of list) {
      const reg = regulationOf(s.tier)
      if (!s.tier.champions || !reg) continue
      const m = memberOf(s.instance, r)
      if (!m || !allowed.has(m.p)) continue
      const ranked = <T extends { rank: number }>(xs: T[], pick: (x: T) => number | null) =>
        [...xs].sort((a, b) => a.rank - b.rank).map(pick).filter((x): x is number => x !== null)
      sets.push({
        id: s.id,
        cc,
        pokemon: m.p,
        name: s.name.trim().slice(0, 60),
        format: formatOf(s.tier),
        regulation: reg,
        items: ranked(s.items_set, (x) => r.item(x.item.name)),
        abilities: ranked(s.abilities_set, (x) => r.ability(x.ability.name)),
        natures: ranked(s.natures_set, (x) => r.nature(x.nature.name)),
        moves: [s.moves_set_1, s.moves_set_2, s.moves_set_3, s.moves_set_4].map((ms) => ranked(ms ?? [], (x) => r.move(x.move.name))),
        sp: m.sp,
        date: (s.update_date ?? s.date_creation).slice(0, 10),
      })
    }
  }

  const data = { updatedAt: new Date().toISOString(), regulation: current, teams, sets, unknown: [...r.unknown] }
  writeFileSync(OUT, JSON.stringify(data))
  const regs = [...new Set(sets.map((s) => s.regulation))].sort().join(', ')
  console.log(
    `Coup Critique : ${teams.length} équipes ${current} (${teams.filter((t) => t.certified).length} certifiées), ${sets.length} sets stratégiques (${regs || 'aucun'}) — ${Math.round(JSON.stringify(data).length / 1024)} Ko${r.unknown.size ? ` — non reconnus : ${[...r.unknown].join(', ')}` : ''}`,
  )
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
