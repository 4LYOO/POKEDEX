/**
 * Données de Pokémon Champions issues de Pokémon Showdown (smogon/pokemon-showdown, commit figé
 * dans data/source.json). Les fichiers TypeScript de Showdown sont LUS COMME DU TEXTE (aucun code
 * tiers n'est exécuté) : on n'en extrait que des champs simples (nombres, chaînes, listes).
 *
 * Fournit :
 * - les Pokémon autorisés par règlement (M-C actuel via le mod « champions », M-B via « championsregmb »),
 * - les objets disponibles, les attaques dont la puissance / précision / PP diffèrent, les talents ajoutés,
 * - les attaques apprenables des Pokémon de Champions absents des learnsets de PokéAPI.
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
  dexPokemon: number[] // Pokémon du Pokédex Champions de PokéAPI
  learned: Set<number> // Pokémon ayant déjà un learnset Champions
}

export type Regulation = { key: string; label: string; format: string; pokemon: number[] }

export type ChampionsData = {
  source: { commit: string; date: string }
  regulations: Regulation[]
  items: number[]
  moveChanges: { id: number; p?: [number | null, number | null]; a?: [number | null, number | null]; pp?: [number | null, number | null] }[]
  abilities: number[]
  unmatched: string[]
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
  const roster = (file: string) => {
    const ids = new Set<number>()
    for (const e of entries(read(file))) {
      if (e.fields.tier === 'Illegal' || (e.fields.isNonstandard !== undefined && e.fields.isNonstandard !== null)) continue
      // Règles « Flat Rules » : ni Fabuleux, ni Légendaires restreints
      if (tags(e.id).some((t) => t === 'Mythical' || t === 'Restricted Legendary')) continue
      const id = pokemonId(e.id)
      if (id) ids.add(id)
      else unmatched.add(`Pokémon ${sdPokemon.get(e.id)?.fields.name ?? e.id}`)
    }
    return [...ids].sort((a, b) => a - b)
  }

  // --- Formats officiels (nom du règlement)
  const formats = read('config/formats.ts')
  const formatName = (mod: string) =>
    [...formats.matchAll(/name: "(\[Gen 9 Champions\] VGC [^"]+)",\n\t\tmod: '([a-z]+)'/g)].find((m) => m[2] === mod && !m[1].includes('Bo3'))?.[1] ?? ''
  const regLabel = (f: string) => f.match(/Reg ([A-Z]-[A-Z])/)?.[1] ?? f
  const regulations: Regulation[] = [
    { mod: 'champions', file: 'data/mods/champions/formats-data.ts' },
    { mod: 'championsregmb', file: 'data/mods/championsregmb/formats-data.ts' },
  ].map(({ mod, file }) => {
    const format = formatName(mod)
    return { key: regLabel(format), label: `Règlement ${regLabel(format)}`, format, pokemon: roster(file) }
  })

  // --- Objets
  const baseItems = new Map(entries(read('data/items.ts')).map((e) => [e.id, e]))
  const modItems = new Map(entries(read('data/mods/champions/items.ts')).map((e) => [e.id, e]))
  const itemByName = new Map(input.items.map((i) => [toId(i.n.en), i.id]))
  const items: number[] = []
  for (const [id, base] of baseItems) {
    const mod = modItems.get(id)
    const ns = mod && 'isNonstandard' in mod.fields ? mod.fields.isNonstandard : base.fields.isNonstandard
    if (ns !== undefined && ns !== null) continue
    const name = String(base.fields.name ?? id)
    const ours = itemByName.get(toId(name))
    if (ours) items.push(ours)
    else unmatched.add(`Objet ${name}`)
  }

  // --- Attaques modifiées (champs numériques simples) et apprentissage
  const baseMoves = new Map(entries(read('data/moves.ts')).map((e) => [e.id, e]))
  const moveByName = new Map(input.moves.map((m) => [toId(m.n.en), m]))
  const moveOf = (sdId: string) => {
    const name = baseMoves.get(sdId)?.fields.name
    return name ? moveByName.get(toId(String(name))) : undefined
  }
  const num = (v: Value | undefined) => (typeof v === 'number' ? v : v === true ? null : undefined) // accuracy: true = touche toujours
  const moveChanges: ChampionsData['moveChanges'] = []
  for (const e of entries(read('data/mods/champions/moves.ts'))) {
    if (e.fields.isNonstandard) continue
    const base = baseMoves.get(e.id)
    const ours = moveOf(e.id)
    if (!base || !ours) continue
    const change: ChampionsData['moveChanges'][number] = { id: ours.id }
    for (const [sd, key] of [
      ['basePower', 'p'],
      ['accuracy', 'a'],
      ['pp', 'pp'],
    ] as const) {
      const to = num(e.fields[sd])
      const from = num(base.fields[sd])
      if (to !== undefined && to !== from) change[key] = [from ?? null, to]
    }
    if (Object.keys(change).length > 1) moveChanges.push(change)
  }

  // --- Talents ajoutés par Champions (absents de la série principale)
  const baseAbilities = new Map(entries(read('data/abilities.ts')).map((e) => [e.id, e]))
  const abilityByName = new Map(input.abilities.map((a) => [toId(a.n.en), a.id]))
  const abilities: number[] = []
  for (const e of entries(read('data/mods/champions/abilities.ts'))) {
    const base = baseAbilities.get(e.id)
    if (e.fields.isNonstandard !== null || !base?.fields.isNonstandard) continue
    const ours = abilityByName.get(toId(String(base.fields.name ?? e.id)))
    if (ours) abilities.push(ours)
    else unmatched.add(`Talent ${base.fields.name ?? e.id}`)
  }

  // --- Learnsets manquants (Pokémon du Pokédex Champions sans attaques dans PokéAPI)
  const sdLearn = learnsets(read('data/mods/champions/learnsets.ts'))
  const sdByOurId = new Map<number, string>()
  for (const id of sdLearn.keys()) {
    const ours = pokemonId(id)
    if (ours && !sdByOurId.has(ours)) sdByOurId.set(ours, id)
  }
  const extraLearnsets: Record<number, number[][]> = {}
  for (const pid of input.dexPokemon) {
    if (input.learned.has(pid)) continue
    const sdId = sdByOurId.get(pid)
    if (!sdId) continue
    const list = sdLearn
      .get(sdId)!
      .map((m) => moveOf(m)?.id)
      .filter((x): x is number => x !== undefined)
      .map((id) => [id, 12]) // méthode « Train » (apprentissage de Champions)
    if (list.length) extraLearnsets[pid] = list
  }

  const data: ChampionsData = {
    source: { commit, date },
    regulations,
    items: items.sort((a, b) => a - b),
    moveChanges,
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
