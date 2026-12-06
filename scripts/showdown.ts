/**
 * Données de Pokémon Champions issues de Pokémon Showdown (smogon/pokemon-showdown, commit figé
 * dans data/source.json). Les fichiers TypeScript de Showdown sont LUS COMME DU TEXTE (aucun code
 * tiers n'est exécuté) : on n'en extrait que des champs simples (nombres, chaînes, listes).
 *
 * Fournit :
 * - les règlements VGC de config/formats.ts (le plus récent = en vigueur) : Pokémon et objets autorisés d'après le mod
 *   du format (« champions », « championsregmb »…) moins sa liste d'interdits (`banlist`),
 * - les attaques, talents et objets modifiés par Champions : valeurs chiffrées, type, effets secondaires, catégories
 *   (tranchante, poing, son…) décrits automatiquement ; changements de comportement décrits dans `NOTES` (relus à la
 *   main) ou signalés comme « fonctionnement modifié » s'ils sont nouveaux,
 * - les talents ajoutés, et les attaques apprises de Champions absentes de PokéAPI (ajoutées aux learnsets).
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const DIR = join(ROOT, '.cache/showdown')
const FILES = [
  'config/formats.ts',
  'data/pokedex.ts',
  'data/moves.ts',
  'data/items.ts',
  'data/abilities.ts',
  'data/mods/champions/formats-data.ts',
  'data/mods/champions/moves.ts',
  'data/mods/champions/items.ts',
  'data/mods/champions/abilities.ts',
  'data/mods/champions/learnsets.ts',
  'data/mods/championsregmb/formats-data.ts',
  'data/mods/championsregmb/items.ts',
]

export function ensureShowdown(source: { repo: string; commit: string }) {
  if (!existsSync(join(DIR, '.git'))) {
    mkdirSync(join(ROOT, '.cache'), { recursive: true })
    console.log('Téléchargement des données Showdown (Champions)…')
    execFileSync('git', ['clone', '--quiet', '--filter=blob:none', '--sparse', '--no-checkout', source.repo, DIR], { stdio: 'inherit' })
    execFileSync('git', ['-C', DIR, 'sparse-checkout', 'set', '--no-cone', ...FILES.map((f) => `/${f}`)], { stdio: 'inherit' })
  }
  const head = execFileSync('git', ['-C', DIR, 'rev-parse', 'HEAD']).toString().trim()
  if (head !== source.commit || !FILES.every((f) => existsSync(join(DIR, f)))) {
    execFileSync('git', ['-C', DIR, 'sparse-checkout', 'set', '--no-cone', ...FILES.map((f) => `/${f}`)], { stdio: 'inherit' })
    try {
      execFileSync('git', ['-C', DIR, 'checkout', '--quiet', source.commit], { stdio: 'inherit' })
    } catch {
      execFileSync('git', ['-C', DIR, 'fetch', '--quiet', '--depth', '1', 'origin', source.commit], { stdio: 'inherit' })
      execFileSync('git', ['-C', DIR, 'checkout', '--quiet', source.commit], { stdio: 'inherit' })
    }
  }
  return execFileSync('git', ['-C', DIR, 'show', '-s', '--format=%cI', 'HEAD']).toString().trim()
}

// ---------------------------------------------------------------- Lecture textuelle

type Value = string | number | boolean | null | Value[]
type Entry = { id: string; fields: Record<string, Value>; body: string }

/** Valeur littérale simple ("x", 'x', 12, null, true, ["a", "b"]) ; undefined sinon. */
export function literal(raw: string): Value | undefined {
  const s = raw.trim().replace(/,$/, '')
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s)
  if (s === 'null') return null
  if (s === 'true' || s === 'false') return s === 'true'
  if (/^"(?:[^"\\]|\\.)*"$/.test(s)) return JSON.parse(s)
  if (/^'(?:[^'\\]|\\.)*'$/.test(s)) return s.slice(1, -1).replace(/\\'/g, "'")
  if (/^\[.*\]$/.test(s)) {
    const items = s
      .slice(1, -1)
      .split(/,(?=(?:[^"]*"[^"]*")*[^"]*$)/)
      .map((x) => x.trim())
      .filter(Boolean)
      .map(literal)
    return items.every((x) => x !== undefined) ? (items as Value[]) : undefined
  }
  return undefined
}

/** Entrées de premier niveau d'un fichier de données Showdown (`\tid: {` … `\t},`). */
export function entries(text: string): Entry[] {
  const out: Entry[] = []
  const re = /^\t([a-z0-9]+): \{\n([\s\S]*?)^\t\},?$/gm
  for (const m of text.matchAll(re)) {
    const fields: Record<string, Value> = {}
    for (const line of m[2].split('\n')) {
      const f = line.match(/^\t\t(\w+): (.+)$/)
      if (!f) continue
      const v = literal(f[2])
      if (v !== undefined) fields[f[1]] = v
    }
    out.push({ id: m[1], fields, body: m[2] })
  }
  return out
}

/** Learnsets : { espèce: [attaques] } (les clés sont des identifiants Showdown). */
export function learnsets(text: string): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const e of entries(text)) {
    const moves = [...e.body.matchAll(/^\t\t\t([a-z0-9]+): \[/gm)].map((m) => m[1])
    out.set(e.id, moves)
  }
  return out
}

export const toId = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')

// ---------------------------------------------------------------- Extraction

export type ChampionsInput = {
  pokemon: { id: number; key: string; sp: number; def: boolean }[]
  moves: { id: number; key: string; n: { en: string }; p?: number | null; a?: number | null; pp?: number | null }[]
  items: { id: number; key: string; n: { en: string } }[]
  abilities: { id: number; key: string; n: { en: string } }[]
  types: { id: number; n: { fr: string; en: string } }[]
  dexPokemon: number[] // Pokémon du Pokédex Champions de PokéAPI
  /** Attaques déjà connues de PokéAPI pour Champions, par Pokémon */
  learned: Map<number, Set<number>>
}

export type Regulation = { key: string; label: string; format: string; pokemon: number[]; items: number[]; from?: string; to?: string }
export type Change = { id: number; notes: string[] }
export type MoveChange = Change & { p?: [number | null, number | null]; a?: [number | null, number | null]; pp?: [number | null, number | null] }

export type ChampionsData = {
  source: { commit: string; date: string }
  regulations: Regulation[]
  /** Objets du règlement en vigueur */
  items: number[]
  moveChanges: MoveChange[]
  abilityChanges: Change[]
  itemChanges: Change[]
  abilities: number[]
  unmatched: string[]
}

/**
 * Changements de comportement (code) relus à la main dans les fichiers du mod Champions, par « genre:identifiant ».
 * Un changement absent d'ici est signalé comme « Fonctionnement modifié » (à relire lors d'une mise à jour).
 */
export const NOTES: Record<string, string> = {
  'ability:flashfire': 'Le bonus de Torche (×1,5 aux attaques Feu) est permanent : il ne disparaît plus.',
  'ability:healer': '50 % de chances par tour (au lieu de 30 %) de soigner le statut d’un allié adjacent.',
  'ability:toxicboost': 'Attaques physiques ×2 (au lieu de ×1,5) quand le Pokémon est empoisonné.',
  'ability:stalwart': 'Les attaques du Pokémon gardent leur cible et passent à travers le Clone.',
  'ability:runaway': 'Le Pokémon ne peut pas être piégé.',
  'move:fakeout': 'Ne peut être choisie qu’au premier tour après l’entrée en jeu (au lieu d’échouer ensuite).',
  'move:firstimpression': 'Ne peut être choisie qu’au premier tour après l’entrée en jeu (au lieu d’échouer ensuite).',
  'move:saltcure': 'Dégâts par tour réduits de moitié : 1/16 des PV (1/8 contre les types Eau et Acier).',
  'move:orderup': 'Pas de hausse de stat si le Nigirigon de l’Oyacata est K.O.',
}

const STATS: Record<string, string> = {
  atk: 'l’Attaque',
  def: 'la Défense',
  spa: 'l’Attaque Spéciale',
  spd: 'la Défense Spéciale',
  spe: 'la Vitesse',
  accuracy: 'la Précision',
  evasion: 'l’Esquive',
}
const STATUS: Record<string, string> = { psn: 'd’empoisonner', tox: 'de gravement empoisonner', par: 'de paralyser', brn: 'de brûler', slp: 'd’endormir', frz: 'de geler' }
const FLAGS: Record<string, string> = { slicing: 'tranchante', punch: 'de poing', sound: 'sonore', bite: 'de morsure', contact: 'directe (contact)', pulse: 'd’aura', bullet: 'balle' }
const TARGETS: Record<string, string> = {
  adjacentAllyOrSelf: 'le lanceur ou un allié adjacent',
  adjacentAlly: 'un allié adjacent',
  allAdjacentFoes: 'tous les adversaires adjacents',
  allAdjacent: 'tous les Pokémon adjacents',
  normal: 'un Pokémon adjacent',
  self: 'le lanceur',
  any: 'n’importe quel Pokémon',
}

/** Champs de premier niveau d'une entrée (texte brut de chaque valeur). */
export function topFields(body: string): Map<string, string> {
  const out = new Map<string, string>()
  const lines = body.split('\n')
  let key: string | null = null
  let buf: string[] = []
  const flush = () => key && out.set(key, buf.join('\n').trim().replace(/,$/, ''))
  for (const line of lines) {
    const m = line.match(/^\t\t(\w+)(?:\(|:\s?)(.*)$/)
    if (m) {
      flush()
      key = m[1]
      buf = [m[2]]
    } else if (key) buf.push(line)
  }
  flush()
  out.delete('inherit')
  out.delete('isNonstandard')
  return out
}
const flagSet = (raw?: string) => new Set([...(raw ?? '').matchAll(/(\w+): 1/g)].map((m) => m[1]))
const boostsOf = (raw?: string) => Object.fromEntries([...(raw ?? '').matchAll(/(\w+): (-?\d+)/g)].map((m) => [m[1], Number(m[2])]))
const levels = (n: number) => `${Math.abs(n)} niveau${Math.abs(n) > 1 ? 'x' : ''}`
const boostText = (b: Record<string, number>, who: string) =>
  Object.entries(b)
    .map(([k, v]) => `${v < 0 ? 'baisse' : 'monte'} ${STATS[k] ?? k} ${who} de ${levels(v)}`)
    .join(', ')
/** Effet secondaire : « 20 % de chances d’apeurer », « 10 % de chances de baisser l’Attaque Spéciale de la cible d’un niveau ». */
function secondaryText(raw?: string): { chance: number | null; what: string } | null {
  if (!raw || raw === 'undefined' || raw.startsWith('undefined')) return null
  const chance = Number(raw.match(/chance: (\d+)/)?.[1] ?? NaN)
  let what = 'un effet'
  if (/volatileStatus: 'flinch'/.test(raw)) what = 'd’apeurer la cible'
  else if (/volatileStatus: 'confusion'/.test(raw)) what = 'de rendre la cible confuse'
  else if (raw.match(/status: '(\w+)'/)) what = STATUS[raw.match(/status: '(\w+)'/)![1]] ?? 'd’infliger un statut'
  else if (/sample\(\['psn', 'par', 'slp'\]\)/.test(raw)) what = 'd’empoisonner, de paralyser ou d’endormir'
  else if (/boosts:/.test(raw)) {
    const self = /self:/.test(raw)
    what = boostText(boostsOf(raw.slice(raw.indexOf('boosts:'))), self ? 'du lanceur' : 'de la cible').replace(/^(baisse|monte)/, (m) => (m === 'baisse' ? 'de baisser' : 'de monter'))
  }
  return { chance: Number.isFinite(chance) ? chance : null, what }
}

/** Description des différences entre une entrée du mod et l'entrée de base. */
export function describeChange(kind: 'move' | 'ability' | 'item', id: string, mod: string, base: string, typeName: (en: string) => string) {
  const m = topFields(mod)
  const b = topFields(base)
  const notes: string[] = []
  let code = false
  for (const [k, raw] of m) {
    if (['basePower', 'accuracy', 'pp', 'name', 'num', 'desc', 'shortDesc'].includes(k)) continue // chiffres : colonnes à part
    if (k === 'priority') notes.push(`Priorité ${b.get(k) ?? '0'} → ${raw}`)
    else if (k === 'type') notes.push(`Type ${typeName(JSON.parse(b.get(k) ?? '""'))} → ${typeName(JSON.parse(raw))}`)
    else if (k === 'category') notes.push(`Catégorie ${JSON.parse(b.get(k) ?? '""')} → ${JSON.parse(raw)}`)
    else if (k === 'target') notes.push(`Peut viser ${TARGETS[JSON.parse(raw)] ?? JSON.parse(raw)}`)
    else if (k === 'flags') {
      const before = flagSet(b.get(k))
      const after = flagSet(raw)
      for (const f of after) if (!before.has(f) && FLAGS[f]) notes.push(`Devient une attaque ${FLAGS[f]}`)
      for (const f of before) if (!after.has(f) && FLAGS[f]) notes.push(`N’est plus une attaque ${FLAGS[f]}`)
    } else if (k === 'secondary') {
      const before = secondaryText(b.get(k))
      const after = secondaryText(raw)
      if (!after && before) notes.push('Plus d’effet secondaire')
      else if (after && /onHit\(/.test(raw) && !/sample/.test(raw)) code = true
      else if (after && before && after.what === before.what && after.chance !== before.chance)
        notes.push(`Effet secondaire : ${after.chance} % de chances ${after.what} (au lieu de ${before.chance} %)`)
      else if (after) notes.push(`Effet secondaire : ${after.chance ?? '?'} % de chances ${after.what}${before ? ` (au lieu de ${before.chance} % de chances ${before.what})` : ''}`)
    } else if (k === 'boosts') {
      const before = boostsOf(b.get(k))
      const after = boostsOf(raw)
      notes.push(`${boostText(after, 'de la cible')}${Object.keys(before).length ? ` (au lieu de ${Object.entries(before).map(([, v]) => levels(v)).join(', ')})` : ''}`)
    } else if (k === 'self' && /boosts:/.test(raw)) {
      const before = boostsOf(b.get(k)?.slice(b.get(k)!.indexOf('boosts:')))
      notes.push(`${boostText(boostsOf(raw.slice(raw.indexOf('boosts:'))), 'du lanceur')}${Object.keys(before).length ? ` (au lieu de ${Object.entries(before).map(([, v]) => levels(v)).join(', ')})` : ''}`)
    } else code = true // fonction, condition… : changement de comportement
  }
  if (code) notes.push(NOTES[`${kind}:${id}`] ?? 'Fonctionnement modifié dans Champions.')
  return notes.map((n) => n[0].toUpperCase() + n.slice(1))
}

export function buildChampions(commit: string, date: string, input: ChampionsInput) {
  const read = (f: string) => readFileSync(join(DIR, f), 'utf8')
  const unmatched = new Set<string>()

  // --- Pokémon : identifiant Showdown → Pokémon PokéAPI
  const dex = entries(read('data/pokedex.ts'))
  const byKey = new Map(input.pokemon.map((p) => [toId(p.key), p.id]))
  const defaultOf = new Map(input.pokemon.filter((p) => p.def).map((p) => [p.sp, p.id]))
  const sdPokemon = new Map<string, Entry>(dex.map((e) => [e.id, e]))
  const pokemonId = (sdId: string): number | null => {
    const direct = byKey.get(sdId)
    if (direct) return direct
    const e = sdPokemon.get(sdId)
    // « Meowstic-F-Mega » → meowstic-female-mega ; « Squawkabilly-Blue » → squawkabilly-blue-plumage
    if (e?.fields.name) {
      const full = toId(String(e.fields.name).replace(/-F(?=-|$)/, '-Female').replace(/-M(?=-|$)/, '-Male'))
      if (byKey.has(full)) return byKey.get(full)!
      const prefixed = [...byKey.keys()].filter((k) => k.startsWith(full))
      if (prefixed.length === 1) return byKey.get(prefixed[0])!
    }
    // Espèce sans forme dans Showdown (ex. « indeedee ») : variété par défaut de PokéAPI
    if (e && !e.fields.forme && typeof e.fields.num === 'number') return defaultOf.get(e.fields.num) ?? null
    return null
  }
  const tags = (sdId: string) => {
    const e = sdPokemon.get(sdId)
    const own = (e?.fields.tags as string[] | undefined) ?? []
    const base = e?.fields.baseSpecies ? (sdPokemon.get(toId(String(e.fields.baseSpecies)))?.fields.tags as string[] | undefined) : undefined
    return [...own, ...(base ?? [])]
  }
  /** Pokémon autorisés par un mod, moins les espèces interdites (« Latias » écarte aussi Méga-Latias). */
  const roster = (mod: string, banned: Set<string>) => {
    const ids = new Set<number>()
    for (const e of entries(read(`data/mods/${mod}/formats-data.ts`))) {
      if (e.fields.tier === 'Illegal' || (e.fields.isNonstandard !== undefined && e.fields.isNonstandard !== null)) continue
      // Règles « Flat Rules » : ni Fabuleux, ni Légendaires restreints
      if (tags(e.id).some((t) => t === 'Mythical' || t === 'Restricted Legendary')) continue
      const sd = sdPokemon.get(e.id)
      if (banned.has(e.id) || (sd?.fields.baseSpecies && banned.has(toId(String(sd.fields.baseSpecies)))) || (sd?.fields.name && banned.has(toId(String(sd.fields.name))))) continue
      const id = pokemonId(e.id)
      if (id) ids.add(id)
      else unmatched.add(`Pokémon ${sd?.fields.name ?? e.id}`)
    }
    return [...ids].sort((a, b) => a - b)
  }

  // --- Objets autorisés par un mod, moins les objets interdits
  const baseItems = new Map(entries(read('data/items.ts')).map((e) => [e.id, e]))
  const itemByName = new Map(input.items.map((i) => [toId(i.n.en), i.id]))
  const itemsOf = (mod: string, banned: Set<string>) => {
    const file = `data/mods/${mod}/items.ts`
    const modItems = new Map(existsSync(join(DIR, file)) ? entries(read(file)).map((e) => [e.id, e]) : [])
    const out: number[] = []
    for (const [id, base] of baseItems) {
      const m = modItems.get(id)
      const ns = m && 'isNonstandard' in m.fields ? m.fields.isNonstandard : base.fields.isNonstandard
      if ((ns !== undefined && ns !== null) || banned.has(id)) continue
      const name = String(base.fields.name ?? id)
      const ours = itemByName.get(toId(name))
      if (ours) out.push(ours)
      else unmatched.add(`Objet ${name}`)
    }
    return out.sort((a, b) => a - b)
  }

  // --- Règlements VGC (config/formats.ts) : le plus récent d'abord ; version Bo3 ignorée
  const formats = read('config/formats.ts')
  const seen = new Set<string>()
  const regulations: Regulation[] = [...formats.matchAll(/\{\n\t\tname: "(\[Gen 9 Champions\] VGC \d{4} Reg ([A-Z]-[A-Z]))",\n([\s\S]*?)\n\t\},/g)]
    .filter((m) => !seen.has(m[2]) && seen.add(m[2]))
    .map((m) => {
      const body = m[3]
      const mod = body.match(/mod: '([a-z0-9]+)'/)?.[1] ?? 'champions'
      const banlist = body.match(/banlist: \[([\s\S]*?)\]/)?.[1] ?? ''
      const banned = new Set([...banlist.matchAll(/'((?:[^'\\]|\\.)*)'|"([^"]*)"/g)].map((b) => toId((b[1] ?? b[2]).replace(/\\'/g, "'"))))
      return { key: m[2], label: `Règlement ${m[2]}`, format: m[1], pokemon: roster(mod, banned), items: itemsOf(mod, banned) }
    })
    .sort((a, b) => b.key.localeCompare(a.key))

  // --- Attaques, talents, objets modifiés
  const typeByEn = new Map(input.types.map((t) => [t.n.en, t.n.fr]))
  const typeName = (en: string) => typeByEn.get(en) ?? en
  const baseMoves = new Map(entries(read('data/moves.ts')).map((e) => [e.id, e]))
  const moveByName = new Map(input.moves.map((m) => [toId(m.n.en), m]))
  const moveOf = (sdId: string) => {
    const name = baseMoves.get(sdId)?.fields.name
    return name ? moveByName.get(toId(String(name))) : undefined
  }
  const num = (v: Value | undefined) => (typeof v === 'number' ? v : v === true ? null : undefined) // accuracy: true = touche toujours
  const moveChanges: MoveChange[] = []
  for (const e of entries(read('data/mods/champions/moves.ts'))) {
    if (e.fields.isNonstandard) continue
    const base = baseMoves.get(e.id)
    const ours = moveOf(e.id)
    if (!base || !ours) continue
    const change: MoveChange = { id: ours.id, notes: describeChange('move', e.id, e.body, base.body, typeName) }
    for (const [sd, key] of [
      ['basePower', 'p'],
      ['accuracy', 'a'],
      ['pp', 'pp'],
    ] as const) {
      const to = num(e.fields[sd])
      const from = num(base.fields[sd])
      if (to !== undefined && to !== from) change[key] = [from ?? null, to]
    }
    if (change.p || change.a || change.pp || change.notes.length) moveChanges.push(change)
  }
  const baseAbilities = new Map(entries(read('data/abilities.ts')).map((e) => [e.id, e]))
  const abilityByName = new Map(input.abilities.map((a) => [toId(a.n.en), a.id]))
  const abilityChanges: Change[] = []
  const abilities: number[] = [] // talents ajoutés par Champions (absents de la série principale)
  for (const e of entries(read('data/mods/champions/abilities.ts'))) {
    const base = baseAbilities.get(e.id)
    const ours = abilityByName.get(toId(String(base?.fields.name ?? e.id)))
    if (!ours) {
      unmatched.add(`Talent ${base?.fields.name ?? e.id}`)
      continue
    }
    if (e.fields.isNonstandard === null && base?.fields.isNonstandard) abilities.push(ours)
    const notes = describeChange('ability', e.id, e.body, base?.body ?? '', typeName)
    if (notes.length) abilityChanges.push({ id: ours, notes })
  }
  const itemChanges: Change[] = []
  for (const e of entries(read('data/mods/champions/items.ts'))) {
    const base = baseItems.get(e.id)
    const ours = itemByName.get(toId(String(base?.fields.name ?? e.id)))
    const notes = describeChange('item', e.id, e.body, base?.body ?? '', typeName)
    if (ours && notes.length) itemChanges.push({ id: ours, notes })
  }

  // --- Attaques apprises : celles de Showdown absentes de PokéAPI (Pokémon nouveaux, ajouts des mises à jour)
  const sdLearn = learnsets(read('data/mods/champions/learnsets.ts'))
  const sdByOurId = new Map<number, string>()
  for (const id of sdLearn.keys()) {
    const ours = pokemonId(id)
    if (ours && !sdByOurId.has(ours)) sdByOurId.set(ours, id)
  }
  const extraLearnsets: Record<number, number[][]> = {}
  const targets = new Set([...input.dexPokemon, ...regulations.flatMap((r) => r.pokemon)])
  for (const pid of targets) {
    const sdId = sdByOurId.get(pid)
    if (!sdId) continue
    const known = input.learned.get(pid) ?? new Set<number>()
    const list = [...new Set(sdLearn.get(sdId)!.map((m) => moveOf(m)?.id).filter((x): x is number => x !== undefined && !known.has(x)))].map((id) => [id, 12]) // méthode « Train »
    if (list.length) extraLearnsets[pid] = list
  }

  const data: ChampionsData = {
    source: { commit, date },
    regulations,
    items: regulations[0]?.items ?? [],
    moveChanges,
    abilityChanges,
    itemChanges,
    abilities,
    unmatched: [...unmatched].sort(),
  }
  return { data, extraLearnsets }
}

/**
 * Talents des Pokémon que PokéAPI laisse vides (Méga récentes), d'après le Pokédex de Showdown.
 * Format de l'appli : [[id], [id, 1]] (1 = talent caché).
 */
export function missingAbilities(pokemon: { key: string; a?: unknown[] }[], abilityId: (name: string) => number | null): Map<string, ([number] | [number, 1])[]> {
  const text = readFileSync(join(DIR, 'data/pokedex.ts'), 'utf8')
  const out = new Map<string, ([number] | [number, 1])[]>()
  for (const p of pokemon) {
    if (p.a?.length) continue
    const e = entries(text).find((x) => x.id === toId(p.key))
    const line = e?.body.match(/^\t\tabilities: \{(.*)\},$/m)?.[1]
    if (!line) continue
    const list = [...line.matchAll(/(\w+): "([^"]+)"/g)]
      .map(([, slot, name]) => {
        const id = abilityId(name)
        return id === null ? null : slot === 'H' ? ([id, 1] as [number, 1]) : ([id] as [number])
      })
      .filter((x): x is [number] | [number, 1] => x !== null)
    if (list.length) out.set(p.key, list)
  }
  return out
}
