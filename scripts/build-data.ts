/**
 * Pipeline de données du Pokédex.
 *
 * 1. Récupère les CSV de PokéAPI (dépôt PokeAPI/pokeapi, commit figé dans data/source.json).
 * 2. Extrait les champs utiles, en français et en anglais.
 * 3. Produit des JSON compacts dans public/data/ :
 *    - core.json          : tout ce qu'il faut pour la liste et les fiches (chargé au démarrage)
 *    - moves.json, abilities.json, items.json, locations.json : index chargés à la demande
 *    - learnsets/<jeu>.json, encounters/<version>.json, flavor/<n>.json : données lourdes, à la demande
 * 4. Applique les corrections manuelles de data/overrides/*.json.
 * 5. Génère le rapport des données manquantes (data/REPORT.md et public/data/report.json).
 *
 * Usage : node scripts/build-data.ts
 * Aucune donnée n'est inventée : un manque reste un manque et il est signalé.
 */
import { buildChampions, ensureShowdown, missingAbilities, toId } from './showdown.ts'
import { buildPkhexEncounters, ensurePkhex, EXTRA_CONDITIONS, EXTRA_METHODS, type PkhexResult } from './pkhex.ts'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = process.cwd()
const SOURCE = JSON.parse(readFileSync(join(ROOT, 'data/source.json'), 'utf8'))
const CACHE = join(ROOT, '.cache')
const REPO_DIR = join(CACHE, 'pokeapi')
const CSV_DIR = join(REPO_DIR, 'data/v2/csv')
const OUT = join(ROOT, 'public/data')

const FR = 5
const EN = 9

type Row = Record<string, string>
type Names = { fr: string; en: string }

// ---------------------------------------------------------------- Source

function ensureSource() {
  const commit: string = SOURCE.pokeapi.commit
  if (!existsSync(join(REPO_DIR, '.git'))) {
    mkdirSync(CACHE, { recursive: true })
    console.log('Téléchargement des CSV PokéAPI…')
    execFileSync('git', ['clone', '--quiet', '--filter=blob:none', '--sparse', '--no-checkout', SOURCE.pokeapi.repo, REPO_DIR], {
      stdio: 'inherit',
    })
    execFileSync('git', ['-C', REPO_DIR, 'sparse-checkout', 'set', 'data/v2/csv'], { stdio: 'inherit' })
  }
  const head = execFileSync('git', ['-C', REPO_DIR, 'rev-parse', 'HEAD']).toString().trim()
  // Extraction forcée si le commit diffère ou si les fichiers n'ont pas encore été extraits
  if (head !== commit || !existsSync(join(CSV_DIR, 'version_groups.csv'))) {
    console.log(`Passage au commit ${commit.slice(0, 7)}…`)
    try {
      execFileSync('git', ['-C', REPO_DIR, 'checkout', '--quiet', commit], { stdio: 'inherit' })
    } catch {
      execFileSync('git', ['-C', REPO_DIR, 'fetch', '--quiet', '--depth', '1', 'origin', commit], { stdio: 'inherit' })
      execFileSync('git', ['-C', REPO_DIR, 'checkout', '--quiet', commit], { stdio: 'inherit' })
    }
  }
}

// ---------------------------------------------------------------- CSV

/** Analyseur CSV (champs entre guillemets, retours à la ligne dans les champs). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i++
        } else quoted = false
      } else field += c
    } else if (c === '"') quoted = true
    else if (c === ',') {
      row.push(field)
      field = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(field)
      rows.push(row)
      row = []
      field = ''
    } else field += c
  }
  if (field !== '' || row.length) {
    row.push(field)
    rows.push(row)
  }
  return rows
}

const tableCache = new Map<string, Row[]>()
function table(name: string): Row[] {
  if (tableCache.has(name)) return tableCache.get(name)!
  const [header, ...rows] = parseCsv(readFileSync(join(CSV_DIR, `${name}.csv`), 'utf8'))
  const out = rows
    .filter((r) => r.length > 1 || r[0] !== '')
    .map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])) as Row)
  tableCache.set(name, out)
  return out
}

const num = (v: string | undefined): number | null => (v === undefined || v === '' ? null : Number(v))
const int = (v: string): number => Number(v)

/** Nettoie un texte de jeu (retours à la ligne forcés, césures, espaces). */
function clean(text: string): string {
  return text
    .replace(/­\n/g, '')
    .replace(/-\n(?=\p{Ll})/gu, '')
    .replace(/[\f\n\r\t\u000b]+/g, ' ')
    .replace(/ /g, ' ')
    .replace(/ {2,}/g, ' ')
    .trim()
}

/** Index id → {fr, en} à partir d'une table de noms. */
function names(tableName: string, idCol: string, nameCol = 'name', langCol = 'local_language_id'): Map<number, Names> {
  const map = new Map<number, Names>()
  for (const r of table(tableName)) {
    const lang = int(r[langCol])
    if (lang !== FR && lang !== EN) continue
    const id = int(r[idCol])
    const entry = map.get(id) ?? { fr: '', en: '' }
    if (lang === FR) entry.fr = clean(r[nameCol])
    else entry.en = clean(r[nameCol])
    map.set(id, entry)
  }
  // Repli : français manquant → anglais (l'interface signale la langue au besoin)
  for (const n of map.values()) if (!n.fr) n.fr = n.en
  return map
}

/**
 * Dernier texte disponible par élément, en français de préférence.
 * Les tables de textes sont classées par groupe de versions : on garde le plus récent.
 */
function latestText(tableName: string, idCol: string, vgCol: string, textCol = 'flavor_text', langCol = 'language_id') {
  const best = new Map<number, { vg: number; lang: number; text: string }>()
  for (const r of table(tableName)) {
    const lang = int(r[langCol])
    if (lang !== FR && lang !== EN) continue
    const id = int(r[idCol])
    const vg = int(r[vgCol])
    const prev = best.get(id)
    // Priorité au français, puis au plus récent
    const better = !prev || (lang === FR && prev.lang !== FR) || (lang === prev.lang && vgOrder(vg) > vgOrder(prev.vg))
    if (better) best.set(id, { vg, lang, text: clean(r[textCol]) })
  }
  return best
}

let VG_ORDER: Map<number, number>
const vgOrder = (vg: number) => VG_ORDER.get(vg) ?? vg

// ---------------------------------------------------------------- Écriture

function write(rel: string, data: unknown) {
  const file = join(OUT, rel)
  mkdirSync(join(file, '..'), { recursive: true })
  const json = JSON.stringify(data)
  writeFileSync(file, json)
  return json.length
}

/** Supprime les propriétés nulles, vides ou fausses pour alléger le JSON. */
function compact<T extends Record<string, unknown>>(o: T): T {
  for (const k of Object.keys(o)) {
    const v = o[k]
    if (v === null || v === undefined || v === false || v === '' || (Array.isArray(v) && v.length === 0)) delete o[k]
  }
  return o
}

// ---------------------------------------------------------------- Constantes de classement

/** Statuts non présents dans PokéAPI (listes officielles). */
const ULTRA_BEASTS = [793, 794, 795, 796, 797, 798, 799, 803, 804, 805, 806]
const PARADOX = [984, 985, 986, 987, 988, 989, 990, 991, 992, 993, 994, 995, 1005, 1006, 1009, 1010, 1020, 1021, 1022, 1023]
const STARTER_FIRSTS = [1, 4, 7, 152, 155, 158, 252, 255, 258, 387, 390, 393, 495, 498, 501, 650, 653, 656, 722, 725, 728, 810, 813, 816, 906, 909, 912]

/** Groupes de versions secondaires : DLC rattachés à leur jeu, jeux hors série principale. */
const DLC_PARENT: Record<string, string> = {
  'the-isle-of-armor': 'sword-shield',
  'the-crown-tundra': 'sword-shield',
  'the-teal-mask': 'scarlet-violet',
  'the-indigo-disk': 'scarlet-violet',
  'mega-dimension': 'legends-za',
}
const SPIN_OFF = new Set(['colosseum', 'xd', 'champions'])
const JAPAN_ONLY = new Set(['red-green-japan', 'blue-japan'])

// ---------------------------------------------------------------- Build

function main() {
  ensureSource()
  const t0 = Date.now()
  rmSync(OUT, { recursive: true, force: true })
  mkdirSync(OUT, { recursive: true })

  // --- Jeux
  const versionGroupsRaw = table('version_groups')
  VG_ORDER = new Map(versionGroupsRaw.map((r) => [int(r.id), int(r.order)]))
  const vgKey = new Map(versionGroupsRaw.map((r) => [int(r.id), r.identifier]))
  const versionNames = names('version_names', 'version_id')
  const regionNames = names('region_names', 'region_id')
  const regionKey = new Map(table('regions').map((r) => [int(r.id), r.identifier]))
  const vgRegions = new Map<number, number[]>()
  for (const r of table('version_group_regions')) {
    const vg = int(r.version_group_id)
    vgRegions.set(vg, [...(vgRegions.get(vg) ?? []), int(r.region_id)])
  }
  const dexByVg = new Map<number, number[]>()
  for (const r of table('pokedex_version_groups')) {
    const vg = int(r.version_group_id)
    dexByVg.set(vg, [...(dexByVg.get(vg) ?? []), int(r.pokedex_id)])
  }
  const versions = table('versions').map((r) => ({
    id: int(r.id),
    key: r.identifier,
    vg: int(r.version_group_id),
    n: versionNames.get(int(r.id)) ?? { fr: r.identifier, en: r.identifier },
  }))

  const games = versionGroupsRaw
    .map((r) => {
      const id = int(r.id)
      const vs = versions.filter((v) => v.vg === id)
      // Les DLC ont une version par jeu de base (« Isolarmure Bouclier »…) : un seul nom suffit
      const isDlc = r.identifier in DLC_PARENT
      const label = (lang: 'fr' | 'en') => {
        const list = vs.map((v) => v.n[lang])
        if (!isDlc) return list.join(' / ')
        // « Épée: L’île solitaire de l’Armure » / « Bouclier: … » → « L’île solitaire de l’Armure »
        const parent = versions.filter((v) => vgKey.get(v.vg) === DLC_PARENT[r.identifier]).map((v) => v.n[lang])
        const stripped = list.map((name) => {
          let out = name
          for (const pn of parent) out = out.replace(new RegExp(`^${escapeRe(pn)}\\s*[:：]\\s*|\\s+${escapeRe(pn)}$`), '')
          return out.trim()
        })
        return [...new Set(stripped)].join(' / ')
      }
      return compact({
        id,
        key: r.identifier,
        gen: int(r.generation_id),
        order: int(r.order),
        n: { fr: label('fr'), en: label('en') },
        versions: vs.map((v) => ({ id: v.id, key: v.key, n: v.n })),
        regions: (vgRegions.get(id) ?? []).map((rid) => regionKey.get(rid)!),
        dexes: dexByVg.get(id) ?? [],
        parent: DLC_PARENT[r.identifier] ?? null,
        spinOff: SPIN_OFF.has(r.identifier),
        japanOnly: JAPAN_ONLY.has(r.identifier),
      })
    })
    .sort((a, b) => a.order - b.order)

  // --- Pokédex régionaux
  const dexNames = names('pokedex_prose', 'pokedex_id')
  const dexEntries = new Map<number, [number, number][]>()
  for (const r of table('pokemon_dex_numbers')) {
    const dex = int(r.pokedex_id)
    dexEntries.set(dex, [...(dexEntries.get(dex) ?? []), [int(r.species_id), int(r.pokedex_number)]])
  }
  const pokedexes = table('pokedexes').map((r) => {
    const id = int(r.id)
    return compact({
      id,
      key: r.identifier,
      n: dexNames.get(id) ?? { fr: r.identifier, en: r.identifier },
      region: r.region_id ? regionKey.get(int(r.region_id)) : null,
      main: r.is_main_series === '1',
      e: (dexEntries.get(id) ?? []).sort((a, b) => a[1] - b[1]),
    })
  })

  // --- Types et tables d'efficacité par génération
  const typeNames = names('type_names', 'type_id')
  const types = table('types')
    .filter((r) => int(r.id) < 10000)
    .map((r) => ({ id: int(r.id), key: r.identifier, gen: int(r.generation_id), n: typeNames.get(int(r.id))! }))
  const efficacy = table('type_efficacy').map((r) => [int(r.damage_type_id), int(r.target_type_id), int(r.damage_factor) / 100])
  const efficacyPast = table('type_efficacy_past').map((r) => ({
    atk: int(r.damage_type_id),
    def: int(r.target_type_id),
    f: int(r.damage_factor) / 100,
    until: int(r.generation_id),
  }))
  /** Table d'une génération : les valeurs « passées » s'appliquent jusqu'à leur génération incluse. */
  const chartFor = (gen: number) => {
    const ids = types.filter((t) => t.gen <= gen && t.key !== 'stellar').map((t) => t.id)
    const m: Record<number, Record<number, number>> = {}
    for (const [atk, def, f] of efficacy) {
      if (!ids.includes(atk) || !ids.includes(def)) continue
      const past = efficacyPast.filter((p) => p.atk === atk && p.def === def && p.until >= gen).sort((a, b) => a.until - b.until)[0]
      const factor = past ? past.f : f
      if (factor !== 1) (m[atk] ??= {})[def] = factor
    }
    return { types: ids, m }
  }
  // Gen 1, Gen 2-5, Gen 6+ (les seuls changements de table)
  const typeCharts = { 1: chartFor(1), 2: chartFor(2), 6: chartFor(6) }

  // --- Libellés divers
  const statKeys = ['hp', 'attack', 'defense', 'special-attack', 'special-defense', 'speed']
  const statNames = names('stat_names', 'stat_id')
  const labels = {
    stats: statKeys.map((_, i) => statNames.get(i + 1)),
    eggGroups: Object.fromEntries(names('egg_group_prose', 'egg_group_id')),
    colors: Object.fromEntries(names('pokemon_color_names', 'pokemon_color_id')),
    shapes: Object.fromEntries(names('pokemon_shape_prose', 'pokemon_shape_id')),
    habitats: Object.fromEntries(names('pokemon_habitat_names', 'pokemon_habitat_id')),
    growthRates: Object.fromEntries(names('growth_rate_prose', 'growth_rate_id')),
    generations: Object.fromEntries(names('generation_names', 'generation_id')),
    regions: Object.fromEntries([...regionNames].map(([id, n]) => [regionKey.get(id), n])),
    moveMethods: Object.fromEntries(names('pokemon_move_method_prose', 'pokemon_move_method_id')),
    damageClasses: Object.fromEntries(names('move_damage_class_prose', 'move_damage_class_id', 'name')),
    targets: Object.fromEntries(names('move_target_prose', 'move_target_id')),
    encounterMethods: { ...Object.fromEntries(names('encounter_method_prose', 'encounter_method_id')), ...EXTRA_METHODS },
    encounterConditions: { ...Object.fromEntries(names('encounter_condition_value_prose', 'encounter_condition_value_id')), ...EXTRA_CONDITIONS },
    evolutionTriggers: Object.fromEntries(names('evolution_trigger_prose', 'evolution_trigger_id')),
  }

  // --- Natures
  const natureNames = names('nature_names', 'nature_id')
  const natures = table('natures').map((r) => ({
    id: int(r.id),
    key: r.identifier,
    n: natureNames.get(int(r.id))!,
    // Index de stat 0-5 (PV = 0) ; neutre si augmentée = diminuée
    up: int(r.increased_stat_id) - 1,
    down: int(r.decreased_stat_id) - 1,
  }))

  // --- Talents
  const abilityNames = names('ability_names', 'ability_id')
  const abilityText = latestText('ability_flavor_text', 'ability_id', 'version_group_id')
  const abilities = table('abilities')
    .filter((r) => r.is_main_series === '1')
    .map((r) => {
      const id = int(r.id)
      const text = abilityText.get(id)
      return compact({
        id,
        key: r.identifier,
        n: abilityNames.get(id) ?? { fr: r.identifier, en: r.identifier },
        gen: int(r.generation_id),
        d: text?.text ?? null,
        dLang: text && text.lang !== FR ? 'en' : null,
      })
    })

  // --- Attaques
  const moveNames = names('move_names', 'move_id')
  const moveText = latestText('move_flavor_text', 'move_id', 'version_group_id')
  const effectProse = new Map(
    table('move_effect_prose')
      .filter((r) => int(r.local_language_id) === EN)
      .map((r) => [int(r.move_effect_id), clean(r.short_effect)]),
  )
  const changelog = new Map<number, Record<string, unknown>[]>()
  for (const r of table('move_changelog')) {
    const id = int(r.move_id)
    // Valeurs en vigueur AVANT le groupe de versions indiqué
    changelog.set(id, [
      ...(changelog.get(id) ?? []),
      compact({
        before: int(r.changed_in_version_group_id),
        t: num(r.type_id),
        p: num(r.power),
        pp: num(r.pp),
        a: num(r.accuracy),
        pr: num(r.priority),
      }),
    ])
  }
  const moves = table('moves')
    .filter((r) => int(r.id) < 10000)
    .map((r) => {
      const id = int(r.id)
      const text = moveText.get(id)
      const chance = r.effect_chance
      const effect = r.effect_id ? effectProse.get(int(r.effect_id))?.replace(/\$effect_chance/g, chance) : null
      return compact({
        id,
        key: r.identifier,
        n: moveNames.get(id) ?? { fr: r.identifier, en: r.identifier },
        gen: int(r.generation_id),
        t: int(r.type_id),
        c: num(r.damage_class_id),
        p: num(r.power),
        a: num(r.accuracy),
        pp: num(r.pp),
        pr: int(r.priority || '0') || null,
        tg: num(r.target_id),
        d: text?.text ?? null,
        dLang: text && text.lang !== FR ? 'en' : null,
        e: effect ?? null,
        ch: changelog.get(id) ?? null,
      })
    })

  // --- Objets (tenables, ou utiles aux évolutions)
  const itemNames = names('item_names', 'item_id')
  const itemText = latestText('item_flavor_text', 'item_id', 'version_group_id')
  // Objets tenables : marqués comme tels, ou appartenant à une catégorie d'objets tenus
  // (PokéAPI ne marque pas la plupart des objets récents : Grosses Bottes, Méga-Gemmes, Cristaux Z…)
  const HELD_CATEGORIES = new Set([
    'held-items', 'choice', 'bad-held-items', 'type-enhancement', 'type-protection', 'plates', 'species-specific',
    'mega-stones', 'z-crystals', 'memories', 'jewels', 'in-a-pinch', 'picky-healing', 'scarves', 'effort-training', 'training',
  ])
  const categoryKey = new Map(table('item_categories').map((r) => [int(r.id), r.identifier]))
  const holdable = new Set([
    ...table('item_flag_map').filter((r) => [5, 6, 7].includes(int(r.item_flag_id))).map((r) => int(r.item_id)),
    ...table('items').filter((r) => HELD_CATEGORIES.has(categoryKey.get(int(r.category_id)) ?? '')).map((r) => int(r.id)),
  ])
  const evolutionItems = new Set<number>()
  for (const r of table('pokemon_evolution')) {
    if (r.trigger_item_id) evolutionItems.add(int(r.trigger_item_id))
    if (r.held_item_id) evolutionItems.add(int(r.held_item_id))
  }
  const itemGens = new Map<number, number[]>()
  for (const r of table('item_game_indices')) {
    const id = int(r.item_id)
    itemGens.set(id, [...(itemGens.get(id) ?? []), int(r.generation_id)].sort((a, b) => a - b))
  }
  const itemCategories = new Map(table('item_categories').map((r) => [int(r.id), r.identifier]))
  const items = table('items')
    .filter((r) => holdable.has(int(r.id)) || evolutionItems.has(int(r.id)))
    .map((r) => {
      const id = int(r.id)
      const text = itemText.get(id)
      return compact({
        id,
        key: r.identifier,
        n: itemNames.get(id) ?? { fr: r.identifier, en: r.identifier },
        cat: itemCategories.get(int(r.category_id)),
        hold: holdable.has(id),
        gens: itemGens.get(id) ?? null,
        d: text?.text ?? null,
        dLang: text && text.lang !== FR ? 'en' : null,
      })
    })

  // --- Espèces
  const speciesNames = names('pokemon_species_names', 'pokemon_species_id')
  const genus = names('pokemon_species_names', 'pokemon_species_id', 'genus')
  const eggGroups = new Map<number, number[]>()
  for (const r of table('pokemon_egg_groups')) {
    const id = int(r.species_id)
    eggGroups.set(id, [...(eggGroups.get(id) ?? []), int(r.egg_group_id)])
  }
  const speciesDex = new Map<number, Record<number, number>>()
  for (const r of table('pokemon_dex_numbers')) {
    const sp = int(r.species_id)
    const m = speciesDex.get(sp) ?? {}
    m[int(r.pokedex_id)] = int(r.pokedex_number)
    speciesDex.set(sp, m)
  }
  const varieties = new Map<number, number[]>()
  for (const r of table('pokemon')) {
    const sp = int(r.species_id)
    varieties.set(sp, [...(varieties.get(sp) ?? []), int(r.id)])
  }
  const speciesRaw = table('pokemon_species')
  const starters = new Set<number>()
  for (const first of STARTER_FIRSTS) {
    starters.add(first)
    // Évolutions de la lignée du starter
    let current = [first]
    while (current.length) {
      const next = speciesRaw.filter((r) => current.includes(int(r.evolves_from_species_id || '0'))).map((r) => int(r.id))
      next.forEach((n) => starters.add(n))
      current = next
    }
  }
  const species = speciesRaw.map((r) => {
    const id = int(r.id)
    return compact({
      id,
      key: r.identifier,
      n: speciesNames.get(id) ?? { fr: r.identifier, en: r.identifier },
      g: genus.get(id) ?? null,
      gen: int(r.generation_id),
      from: num(r.evolves_from_species_id),
      chain: num(r.evolution_chain_id),
      color: num(r.color_id),
      shape: num(r.shape_id),
      habitat: num(r.habitat_id),
      gender: int(r.gender_rate), // -1 : asexué, sinon huitièmes de femelles
      capture: int(r.capture_rate),
      happy: num(r.base_happiness),
      hatch: num(r.hatch_counter),
      growth: int(r.growth_rate_id),
      eggs: eggGroups.get(id) ?? null,
      genderDiff: r.has_gender_differences === '1',
      baby: r.is_baby === '1',
      legendary: r.is_legendary === '1',
      mythical: r.is_mythical === '1',
      ultraBeast: ULTRA_BEASTS.includes(id),
      paradox: PARADOX.includes(id),
      starter: starters.has(id),
      order: int(r.order),
      dex: speciesDex.get(id) ?? null,
      v: varieties.get(id) ?? [],
    })
  })

  // --- Pokémon (variétés : formes ayant leurs propres stats, Méga, régionales, Gigamax…)
  const byPokemon = <T>(rows: Row[], f: (r: Row) => T, idCol = 'pokemon_id') => {
    const map = new Map<number, T[]>()
    for (const r of rows) {
      const id = int(r[idCol])
      map.set(id, [...(map.get(id) ?? []), f(r)])
    }
    return map
  }
  const pTypes = byPokemon(table('pokemon_types'), (r) => [int(r.slot), int(r.type_id)] as [number, number])
  const pStats = byPokemon(table('pokemon_stats'), (r) => [int(r.stat_id), int(r.base_stat), int(r.effort)])
  const pAbilities = byPokemon(table('pokemon_abilities'), (r) => [int(r.slot), int(r.ability_id), int(r.is_hidden)])
  const pTypesPast = byPokemon(table('pokemon_types_past'), (r) => [int(r.generation_id), int(r.slot), int(r.type_id)])
  const pStatsPast = byPokemon(table('pokemon_stats_past'), (r) => [int(r.generation_id), int(r.stat_id), int(r.base_stat)])
  const pAbilitiesPast = byPokemon(table('pokemon_abilities_past'), (r) => [int(r.generation_id), int(r.slot), int(r.ability_id), int(r.is_hidden)])
  const formsByPokemon = byPokemon(table('pokemon_forms'), (r) => int(r.id))

  const groupPast = <T>(rows: number[][] | undefined, build: (gen: number, rs: number[][]) => T) => {
    if (!rows) return null
    const gens = [...new Set(rows.map((r) => r[0]))].sort((a, b) => a - b)
    return gens.map((g) => build(g, rows.filter((r) => r[0] === g)))
  }

  const formNames = names('pokemon_form_names', 'pokemon_form_id', 'form_name')
  const formFullNames = names('pokemon_form_names', 'pokemon_form_id', 'pokemon_name')
  const formsRaw = table('pokemon_forms')
  const defaultFormOf = new Map<number, Row>()
  for (const r of formsRaw) if (r.is_default === '1') defaultFormOf.set(int(r.pokemon_id), r)

  const pokemon = table('pokemon').map((r) => {
    const id = int(r.id)
    const key = r.identifier
    const stats = (pStats.get(id) ?? []).sort((a, b) => a[0] - b[0])
    const df = defaultFormOf.get(id)
    const dfId = df ? int(df.id) : null
    return compact({
      id,
      key,
      sp: int(r.species_id),
      def: r.is_default === '1',
      // Nom propre de la variété (« Méga-Dracaufeu X », « Raichu d'Alola »…)
      n: dfId && formFullNames.get(dfId)?.en ? formFullNames.get(dfId) : null,
      fn: dfId && formNames.get(dfId)?.en ? formNames.get(dfId) : null,
      kind: varietyKind(key, r.is_default === '1'),
      region: regionalTag(key),
      h: num(r.height), // décimètres
      w: num(r.weight), // hectogrammes
      xp: num(r.base_experience),
      t: (pTypes.get(id) ?? []).sort((a, b) => a[0] - b[0]).map((x) => x[1]),
      s: stats.map((x) => x[1]),
      ev: stats.map((x) => x[2]),
      a: (pAbilities.get(id) ?? []).sort((a, b) => a[0] - b[0]).map((x) => (x[2] ? [x[1], 1] : [x[1]])),
      // Historique : valeurs en vigueur jusqu'à la génération indiquée incluse
      tp: groupPast(pTypesPast.get(id), (gen, rs) => ({ until: gen, t: rs.sort((a, b) => a[1] - b[1]).map((x) => x[2]) })),
      stp: groupPast(pStatsPast.get(id), (gen, rs) => ({ until: gen, s: Object.fromEntries(rs.map((x) => [x[1] - 1, x[2]])) })),
      ap: groupPast(pAbilitiesPast.get(id), (gen, rs) => ({ until: gen, a: rs.map((x) => [x[2], x[3], x[1]]) })),
      forms: formsByPokemon.get(id) ?? [],
    })
  })
  const formTypes = byPokemon(table('pokemon_form_types'), (r) => [int(r.slot), int(r.type_id)], 'pokemon_form_id')
  const forms = formsRaw.map((r) => {
    const id = int(r.id)
    return compact({
      id,
      key: r.identifier,
      fk: r.form_identifier,
      p: int(r.pokemon_id),
      def: r.is_default === '1',
      battle: r.is_battle_only === '1',
      mega: r.is_mega === '1',
      vg: num(r.introduced_in_version_group_id),
      n: formNames.get(id)?.en ? formNames.get(id) : null,
      full: formFullNames.get(id)?.en ? formFullNames.get(id) : null,
      t: formTypes.get(id)?.sort((a, b) => a[0] - b[0]).map((x) => x[1]) ?? null,
    })
  })

  // --- Évolutions (conditions détaillées, par espèce évoluée)
  const evolutions: Record<number, Record<string, unknown>[]> = {}
  for (const r of table('pokemon_evolution')) {
    const sp = int(r.evolved_species_id)
    ;(evolutions[sp] ??= []).push(
      compact({
        trig: num(r.evolution_trigger_id),
        vg: num(r.version_group_id),
        item: num(r.trigger_item_id),
        held: num(r.held_item_id),
        lvl: num(r.minimum_level),
        gender: num(r.gender_id),
        loc: num(r.location_id),
        time: r.time_of_day || null,
        move: num(r.known_move_id),
        moveType: num(r.known_move_type_id),
        happy: num(r.minimum_happiness),
        beauty: num(r.minimum_beauty),
        affection: num(r.minimum_affection),
        rel: num(r.relative_physical_stats),
        party: num(r.party_species_id),
        partyType: num(r.party_type_id),
        trade: num(r.trade_species_id),
        rain: r.needs_overworld_rain === '1',
        upside: r.turn_upside_down === '1',
        multi: r.needs_multiplayer === '1',
        rock: r.near_special_rock === '1',
        region: num(r.region_id),
        fromForm: num(r.required_pokemon_form_id),
        toForm: num(r.evolved_pokemon_form_id),
        usedMove: num(r.used_move_id),
        moveCount: num(r.minimum_move_count),
        steps: num(r.minimum_steps),
        damage: num(r.minimum_damage_taken),
        natures: num(r.nature_bitmask),
        chance: num(r.percentage_chance),
      }),
    )
  }

  // --- Corrections manuelles
  const overrides = loadOverrides()
  applyById(pokemon, overrides.pokemon)
  applyById(species, overrides.species)
  applyById(moves, overrides.moves)
  applyById(abilities, overrides.abilities)
  applyById(items, overrides.items)

  // --- Learnsets par groupe de versions
  const machineLabel = new Map<string, string>() // "vg:move" → « CT24 »
  for (const r of table('machines')) {
    const n = itemNames.get(int(r.item_id))
    if (n) machineLabel.set(`${r.version_group_id}:${r.move_id}`, n.fr)
  }
  const learn = new Map<number, Map<number, number[][]>>()
  for (const r of table('pokemon_moves')) {
    const vg = int(r.version_group_id)
    const pid = int(r.pokemon_id)
    const byVg = learn.get(vg) ?? new Map()
    const list = byVg.get(pid) ?? []
    const level = int(r.level || '0')
    list.push(level ? [int(r.move_id), int(r.pokemon_move_method_id), level] : [int(r.move_id), int(r.pokemon_move_method_id)])
    byVg.set(pid, list)
    learn.set(vg, byVg)
  }
  for (const [vgk, entries] of Object.entries(overrides.learnsets ?? {})) {
    const vg = versionGroupsRaw.find((r) => r.identifier === vgk)
    if (!vg) continue
    const byVg = learn.get(int(vg.id)) ?? new Map()
    for (const [pid, list] of Object.entries(entries as Record<string, number[][]>)) byVg.set(Number(pid), list)
    learn.set(int(vg.id), byVg)
  }
  // --- Pokémon Champions : données Showdown (règlements, objets, attaques) et learnsets manquants
  const championsVg = versionGroupsRaw.find((r) => r.identifier === 'champions')
  let champions: ReturnType<typeof buildChampions> | null = null
  if (championsVg && SOURCE.showdown) {
    const date = ensureShowdown(SOURCE.showdown)
    const vg = int(championsVg.id)
    const byVg = learn.get(vg) ?? new Map<number, number[][]>()
    const dexSpecies = pokedexes.find((d) => d.key === 'champions')?.e?.map(([sp]: number[]) => sp) ?? []
    const defaultVariety = new Map(pokemon.filter((p) => p.def).map((p) => [p.sp, p.id]))
    champions = buildChampions(SOURCE.showdown.commit, date, {
      pokemon,
      moves,
      items,
      abilities,
      types,
      dexPokemon: dexSpecies.map((sp: number) => defaultVariety.get(sp)).filter(Boolean),
      learned: new Map([...byVg].map(([pid, l]) => [pid, new Set(l.map((x: number[]) => x[0]))])),
    })
    // Ajout (sans retrait) des attaques de Showdown absentes de PokéAPI
    for (const [pid, list] of Object.entries(champions.extraLearnsets)) byVg.set(Number(pid), [...(byVg.get(Number(pid)) ?? []), ...list])
    // Talents absents de PokéAPI (Méga récentes) : Pokédex de Showdown
    const abilityByName = new Map(abilities.map((a) => [toId(a.n.en), a.id]))
    const filled = missingAbilities(pokemon, (n) => abilityByName.get(toId(n)) ?? null)
    for (const p of pokemon) if (filled.has(p.key)) p.a = filled.get(p.key)
    if (filled.size) console.log(`Talents complétés depuis Showdown : ${[...filled.keys()].join(', ')}`)
    learn.set(vg, byVg)
    // Périodes officielles des règlements (data/source.json)
    for (const r of champions.data.regulations) Object.assign(r, SOURCE.championsRegulations?.[r.key] ?? {})
    write('champions.json', champions.data)
    console.log(
      `Champions (Showdown ${SOURCE.showdown.commit.slice(0, 7)}) : ${champions.data.regulations.map((r) => `${r.key} ${r.pokemon.length} Pokémon`).join(', ')}, ` +
        `${champions.data.items.length} objets, ${champions.data.moveChanges.length} attaques, ${champions.data.abilityChanges.length} talents et ` +
        `${champions.data.itemChanges.length} objets modifiés, ${Object.values(champions.extraLearnsets).flat().length} attaques apprises ajoutées ` +
        `(${Object.keys(champions.extraLearnsets).length} Pokémon), non reconnus : ${champions.data.unmatched.join(', ') || 'aucun'}`,
    )
  }
  let learnBytes = 0
  for (const [vg, byVg] of learn) {
    const machines: Record<number, string> = {}
    for (const list of byVg.values())
      for (const [move, method] of list) {
        const label = machineLabel.get(`${vg}:${move}`)
        if (method === 4 && label) machines[move] = label
      }
    learnBytes += write(`learnsets/${vgKey.get(vg)}.json`, { m: machines, p: Object.fromEntries(byVg) })
  }

  // --- Descriptions du Pokédex, par version (français, sinon anglais), découpées par centaine
  const flavor = new Map<number, Map<number, [string, string]>>()
  for (const r of table('pokemon_species_flavor_text')) {
    const lang = int(r.language_id)
    if (lang !== FR && lang !== EN) continue
    const sp = int(r.species_id)
    const v = int(r.version_id)
    const m = flavor.get(sp) ?? new Map()
    const prev = m.get(v)
    if (!prev || (lang === FR && prev[0] !== 'fr')) m.set(v, [lang === FR ? 'fr' : 'en', clean(r.flavor_text)])
    flavor.set(sp, m)
  }
  // Textes français relevés sur Poképédia (scripts/build-pokepedia.ts), là où PokéAPI n'en a pas
  const pokepediaFile = join(ROOT, 'data/pokepedia/flavor.json')
  let pokepediaCount = 0
  if (existsSync(pokepediaFile)) {
    const versionIdByKey = new Map(versions.map((v) => [v.key, v.id]))
    const { entries } = JSON.parse(readFileSync(pokepediaFile, 'utf8')) as { entries: Record<string, Record<string, string>> }
    for (const [sp, byVersion] of Object.entries(entries)) {
      const m = flavor.get(Number(sp)) ?? new Map<number, [string, string]>()
      for (const [vk, text] of Object.entries(byVersion)) {
        const v = versionIdByKey.get(vk)
        if (v === undefined || m.get(v)?.[0] === 'fr') continue
        m.set(v, ['fr', text])
        pokepediaCount++
      }
      flavor.set(Number(sp), m)
    }
    console.log(`Descriptions françaises ajoutées depuis Poképédia : ${pokepediaCount}`)
  }
  const chunks = new Map<number, Record<number, [number, string, string][]>>()
  for (const [sp, m] of flavor) {
    const c = Math.floor((sp - 1) / 100)
    const chunk = chunks.get(c) ?? {}
    chunk[sp] = [...m].map(([v, [lang, text]]) => [v, lang, text])
    chunks.set(c, chunk)
  }
  let flavorBytes = 0
  for (const [c, chunk] of chunks) flavorBytes += write(`flavor/${c}.json`, chunk)

  // --- Lieux de capture, par version
  const areaNames = names('location_area_prose', 'location_area_id')
  const locationNames = names('location_names', 'location_id')
  const slots = new Map(table('encounter_slots').map((r) => [int(r.id), { method: int(r.encounter_method_id), rarity: num(r.rarity) }]))
  const conditions = new Map<number, number[]>()
  for (const r of table('encounter_condition_value_map')) {
    const id = int(r.encounter_id)
    conditions.set(id, [...(conditions.get(id) ?? []), int(r.encounter_condition_value_id)])
  }
  const encounters = new Map<number, Map<number, Map<string, number[]>>>() // version → pokémon → clé → [zone, méthode, min, max, taux, ...conditions]
  for (const r of table('encounters')) {
    const v = int(r.version_id)
    const pid = int(r.pokemon_id)
    const slot = slots.get(int(r.encounter_slot_id))
    const conds = (conditions.get(int(r.id)) ?? []).sort((a, b) => a - b)
    const area = int(r.location_area_id)
    const k = `${area}:${slot?.method}:${conds.join('.')}`
    const byV = encounters.get(v) ?? new Map()
    const byP = byV.get(pid) ?? new Map()
    const prev = byP.get(k)
    const min = int(r.min_level)
    const max = int(r.max_level)
    const rarity = slot?.rarity ?? 0
    if (prev) {
      prev[2] = Math.min(prev[2], min)
      prev[3] = Math.max(prev[3], max)
      prev[4] += rarity
    } else byP.set(k, [area, slot?.method ?? 0, min, max, rarity, ...conds])
    byV.set(pid, byP)
    encounters.set(v, byV)
  }
  // Jeux récents absents de PokéAPI : tables de rencontre extraites des jeux (PKHeX)
  let pkhex: PkhexResult | null = null
  if (SOURCE.pkhex) {
    ensurePkhex(SOURCE.pkhex)
    const formIndex = new Map<string, number>()
    const speciesOfPokemon = new Map(pokemon.map((p) => [p.id, p.sp]))
    for (const r of table('pokemon_forms')) {
      const sp = speciesOfPokemon.get(int(r.pokemon_id))
      const k = `${sp}:${int(r.form_order) - 1}`
      if (sp && !formIndex.has(k)) formIndex.set(k, int(r.pokemon_id))
    }
    const defaultOf = new Map(pokemon.filter((p) => p.def).map((p) => [p.sp, p.id]))
    const regionIds = new Set(regionKey.values())
    pkhex = buildPkhexEncounters(SOURCE.pkhex.commit, {
      // Formes 30 et plus : « forme quelconque » dans PKHeX (motifs de Prismillon, couleurs de Météno)
      pokemonOf: (sp, form) => formIndex.get(`${sp}:${form}`) ?? (form === 0 || form >= 30 ? (defaultOf.get(sp) ?? null) : null),
      regionOf: (k) => (regionIds.has(k) ? k : null),
    })
    const versionId = new Map(versions.map((v) => [v.key, v.id]))
    const added: string[] = []
    for (const [vk, byP] of pkhex.byVersion) {
      const vid = versionId.get(vk)
      // N'ajoute rien là où PokéAPI a déjà des lieux
      if (vid === undefined || encounters.has(vid)) continue
      encounters.set(vid, new Map([...byP].map(([pid, list]) => [pid, new Map(list.map((t, i) => [String(i), t]))])))
      added.push(vk)
    }
    console.log(`Lieux (PKHeX ${SOURCE.pkhex.commit.slice(0, 7)}) : ${added.join(', ')}${pkhex.unknown.length ? ` — formes non reconnues : ${pkhex.unknown.join(', ')}` : ''}`)
  }
  let encounterBytes = 0
  const versionKey = new Map(versions.map((v) => [v.id, v.key]))
  for (const [v, byV] of encounters) {
    encounterBytes += write(
      `encounters/${versionKey.get(v)}.json`,
      Object.fromEntries([...byV].map(([pid, m]) => [pid, [...m.values()]])),
    )
  }
  const areas = {
    ...Object.fromEntries(
      table('location_areas').map((r) => [int(r.id), compact({ l: int(r.location_id), n: areaNames.get(int(r.id))?.en ? areaNames.get(int(r.id)) : null })]),
    ),
    ...(pkhex?.areas ?? {}),
  }
  const locations = {
    ...Object.fromEntries(
      table('locations').map((r) => [
        int(r.id),
        compact({ n: locationNames.get(int(r.id)) ?? { fr: r.identifier, en: r.identifier }, r: r.region_id ? regionKey.get(int(r.region_id)) : null }),
      ]),
    ),
    ...Object.fromEntries(Object.entries(pkhex?.locations ?? {}).map(([id, l]) => [id, compact(l)])),
  }

  // --- Index à la demande
  const movesBytes = write('moves.json', moves)
  const abilitiesBytes = write('abilities.json', abilities)
  const itemsBytes = write('items.json', items)
  const locationsBytes = write('locations.json', { areas, locations })

  // --- Rapport des données manquantes
  const report = buildReport({ games, pokedexes, species, pokemon, learn, flavor, encounters, versions, pkhex })

  // --- Fichier principal
  const builtAt = new Date().toISOString()
  const meta = {
    version: builtAt.slice(0, 10).replace(/-/g, '.'),
    builtAt,
    source: { pokeapi: SOURCE.pokeapi.commit, sprites: SOURCE.sprites.commit },
    counts: { species: species.length, pokemon: pokemon.length, forms: forms.length, moves: moves.length, abilities: abilities.length, items: items.length },
  }
  const coreBytes = write('core.json', {
    meta,
    games,
    pokedexes,
    types,
    typeCharts,
    natures,
    labels,
    // Noms des talents et attaques : nécessaires aux filtres et à la recherche
    abilityNames: Object.fromEntries(abilities.map((a) => [a.id, a.n])),
    species,
    pokemon,
    forms,
    evolutions,
  })
  write('report.json', report)
  // Méta compétitive figée (scripts/build-meta.ts) : copiée telle quelle
  // et monde des jeux (scripts/build-world.ts : lieux, objets, Pokémon sauvages, dresseurs)
  // Cartes des jeux (scripts/build-maps.ts) : zones en JSON, images dans public/img/maps
  const mapsDir = join(ROOT, 'data/maps')
  if (existsSync(mapsDir)) {
    const imgDir = join(ROOT, 'public/img/maps')
    mkdirSync(imgDir, { recursive: true })
    for (const f of readdirSync(mapsDir)) {
      if (f.endsWith('.json')) write(`maps/${f}`, JSON.parse(readFileSync(join(mapsDir, f), 'utf8')))
      else if (f.endsWith('.webp')) writeFileSync(join(imgDir, f), readFileSync(join(mapsDir, f)))
    }
  }
  // Sprites des dresseurs (scripts/build-world.ts)
  const trainersDir = join(ROOT, 'data/trainers')
  if (existsSync(trainersDir)) {
    const imgDir = join(ROOT, 'public/img/trainers')
    mkdirSync(imgDir, { recursive: true })
    for (const f of readdirSync(trainersDir)) writeFileSync(join(imgDir, f), readFileSync(join(trainersDir, f)))
  }
  for (const dir of ['meta', 'world']) {
    const src = join(ROOT, 'data', dir)
    if (existsSync(src))
      for (const f of readdirSync(src).filter((x) => x.endsWith('.json'))) write(`${dir}/${f}`, JSON.parse(readFileSync(join(src, f), 'utf8')))
  }
  writeFileSync(join(ROOT, 'data/REPORT.md'), reportMarkdown(report, meta))

  const kb = (n: number) => `${(n / 1024).toFixed(0)} Ko`
  console.log(`\nDonnées générées en ${((Date.now() - t0) / 1000).toFixed(1)} s dans public/data/`)
  console.log(`  core.json        ${kb(coreBytes)}  (${species.length} espèces, ${pokemon.length} Pokémon, ${forms.length} formes)`)
  console.log(`  moves.json       ${kb(movesBytes)}  (${moves.length} attaques)`)
  console.log(`  abilities.json   ${kb(abilitiesBytes)}`)
  console.log(`  items.json       ${kb(itemsBytes)}  (${items.length} objets)`)
  console.log(`  locations.json   ${kb(locationsBytes)}`)
  console.log(`  learnsets/       ${kb(learnBytes)}  (${learn.size} jeux)`)
  console.log(`  encounters/      ${kb(encounterBytes)}  (${encounters.size} versions)`)
  console.log(`  flavor/          ${kb(flavorBytes)}`)
  console.log(`\nRapport des manques : data/REPORT.md`)
}

// ---------------------------------------------------------------- Aides

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function stripVersionSuffix(list: string[], lang: 'fr' | 'en') {
  // « Isolarmure Bouclier » / « Isolarmure Épée » → « Isolarmure »
  if (list.length < 2) return list[0] ?? ''
  const words = list.map((s) => s.split(' '))
  const common: string[] = []
  for (let i = 0; i < words[0].length; i++) {
    if (words.every((w) => w[i] === words[0][i])) common.push(words[0][i])
    else break
  }
  return common.length ? common.join(' ') : list.join(lang === 'fr' ? ' / ' : ' / ')
}

function varietyKind(key: string, isDefault: boolean) {
  if (isDefault) return null
  if (/-mega(-[xyz])?$|-mega-/.test(key) || key.endsWith('-mega')) return 'mega'
  if (key.endsWith('-gmax')) return 'gmax'
  if (key.endsWith('-primal')) return 'primal'
  if (regionalTag(key)) return 'regional'
  return 'alt'
}

function regionalTag(key: string) {
  const m = key.match(/-(alola|galar|hisui|paldea)(-|$)/)
  return m ? m[1] : null
}

type Overrides = {
  pokemon?: Record<string, Record<string, unknown>>
  species?: Record<string, Record<string, unknown>>
  moves?: Record<string, Record<string, unknown>>
  abilities?: Record<string, Record<string, unknown>>
  items?: Record<string, Record<string, unknown>>
  learnsets?: Record<string, Record<string, number[][]>>
}

/** Fusionne tous les fichiers data/overrides/*.json (par ordre alphabétique). */
function loadOverrides(): Overrides {
  const dir = join(ROOT, 'data/overrides')
  const merged: Overrides = {}
  if (!existsSync(dir)) return merged
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.json')).sort()) {
    const data = JSON.parse(readFileSync(join(dir, file), 'utf8')) as Overrides
    for (const [section, entries] of Object.entries(data)) {
      if (section.startsWith('$')) continue
      const target = ((merged as Record<string, Record<string, unknown>>)[section] ??= {})
      Object.assign(target, entries)
    }
    console.log(`Corrections appliquées : ${file}`)
  }
  return merged
}

function applyById(list: Record<string, unknown>[], patches?: Record<string, Record<string, unknown>>) {
  if (!patches) return
  for (const [id, patch] of Object.entries(patches)) {
    const target = list.find((x) => String(x.id) === id || x.key === id)
    if (target) Object.assign(target, patch)
    else if (patch.id) list.push(patch)
    else console.warn(`  Correction ignorée : ${id} introuvable`)
  }
}

type ReportInput = {
  games: Record<string, any>[]
  pokedexes: Record<string, any>[]
  species: Record<string, any>[]
  pokemon: Record<string, any>[]
  learn: Map<number, Map<number, number[][]>>
  flavor: Map<number, Map<number, [string, string]>>
  encounters: Map<number, Map<number, unknown>>
  versions: { id: number; key: string; vg: number; n: Names }[]
  pkhex: PkhexResult | null
}

function buildReport({ games, pokedexes, species, pokemon, learn, flavor, encounters, versions, pkhex }: ReportInput) {
  const varietiesOf = new Map<number, number[]>()
  for (const p of pokemon) varietiesOf.set(p.sp, [...(varietiesOf.get(p.sp) ?? []), p.id])
  const speciesName = new Map(species.map((s) => [s.id, s.n.fr]))
  return games.map((g) => {
    // Espèces des Pokédex du jeu (et de ceux de ses DLC, rattachés séparément)
    const dexSpecies = new Set<number>()
    for (const d of g.dexes ?? []) for (const [sp] of pokedexes.find((x) => x.id === d)?.e ?? []) dexSpecies.add(sp)
    const list = [...dexSpecies].sort((a, b) => a - b)
    // PokéAPI range les attaques et descriptions des DLC dans le jeu de base
    const parent = g.parent ? games.find((x) => x.key === g.parent) : null
    const learnVgs = [g.id, parent?.id].filter(Boolean) as number[]
    // Une espèce a des attaques si l'une de ses formes en a (ex. Caninos de Hisui dans Légendes Arceus)
    const learnsetOf = (sp: number) => learnVgs.some((vg) => (varietiesOf.get(sp) ?? []).some((pid) => learn.get(vg)?.get(pid)?.length))
    const byVg = learnVgs.some((vg) => learn.get(vg)?.size)
    const noMoves = list.filter((sp) => !learnsetOf(sp))
    const vs = versions.filter((v) => learnVgs.includes(v.vg))
    const noFlavor = list.filter((sp) => vs.every((v) => !flavor.get(sp)?.get(v.id)))
    const flavorEnOnly = list.filter((sp) => vs.some((v) => flavor.get(sp)?.get(v.id)) && vs.every((v) => flavor.get(sp)?.get(v.id)?.[0] !== 'fr'))
    const hasEncounters = vs.some((v) => encounters.has(v.id))
    return {
      key: g.key,
      n: g.n,
      gen: g.gen,
      spinOff: !!g.spinOff,
      dlc: g.parent ?? null,
      japanOnly: !!g.japanOnly,
      dexSize: list.length,
      noDex: list.length === 0,
      movesMissing: noMoves.length,
      movesMissingSample: noMoves.slice(0, 12).map((sp) => speciesName.get(sp)),
      noLearnset: !byVg,
      flavorMissing: noFlavor.length,
      flavorEnglishOnly: flavorEnOnly.length,
      noEncounters: !hasEncounters,
      // Lieux issus de PKHeX : pas de taux, versions parfois confondues
      encounterSource: hasEncounters && vs.some((v) => pkhex?.byVersion.has(v.key)) ? 'pkhex' : 'pokeapi',
      encounterVersionsMerged: !!pkhex?.merged.includes(g.key),
    }
  })
}

function reportMarkdown(report: ReturnType<typeof buildReport>, meta: { builtAt: string; counts: Record<string, number> }) {
  const lines = [
    '# Rapport des données manquantes',
    '',
    `Généré le ${new Date(meta.builtAt).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })} à partir de PokéAPI (commit ${SOURCE.pokeapi.commit.slice(0, 7)}).`,
    '',
    `Contenu : ${meta.counts.species} espèces, ${meta.counts.pokemon} Pokémon (variétés), ${meta.counts.forms} formes, ${meta.counts.moves} attaques, ${meta.counts.abilities} talents, ${meta.counts.items} objets.`,
    '',
    'Les manques se corrigent dans `data/overrides/` (voir le README de ce dossier). Rien n\'est inventé.',
    '',
    'Sources complémentaires (commits figés dans `data/source.json`) :',
    `- Pokémon Showdown (${SOURCE.showdown?.commit?.slice(0, 7) ?? '—'}) : Pokémon Champions (règlements, objets, attaques modifiées, attaques des Pokémon absents de PokéAPI).`,
    '- Poképédia (www.pokepedia.fr, CC BY-NC-SA) : descriptions du Pokédex en français absentes de PokéAPI (instantané `data/pokepedia/flavor.json`) ; lieux, objets, Pokémon sauvages et dresseurs importants (`data/world/`).',
    `- PKHeX (${SOURCE.pkhex?.commit?.slice(0, 7) ?? '—'}) : lieux de capture de Diamant Étincelant / Perle Scintillante, Légendes Arceus, Écarlate / Violet (versions confondues) et Légendes Z-A, sans taux d'apparition.`,
    '',
    '## Par jeu',
    '',
    '| Jeu | Pokédex | Sans attaques | Sans description | Description en anglais seulement | Lieux de capture |',
    '|---|---:|---:|---:|---:|---|',
  ]
  for (const r of report) {
    const name = `${r.n.fr}${r.spinOff ? ' *(hors série)*' : ''}${r.dlc ? ' *(DLC)*' : ''}${r.japanOnly ? ' *(Japon)*' : ''}`
    lines.push(
      `| ${name} | ${r.noDex ? '—' : r.dexSize} | ${r.noLearnset ? '**aucun learnset**' : r.movesMissing} | ${r.flavorMissing} | ${r.flavorEnglishOnly} | ${r.noEncounters ? '**aucun**' : 'oui'} |`,
    )
  }
  lines.push('', '## Points d\'attention', '')
  for (const r of report) {
    if (r.noDex) continue
    if (r.noLearnset) lines.push(`- ${r.n.fr} : aucune attaque disponible dans PokéAPI.`)
    else if (r.movesMissing) lines.push(`- ${r.n.fr} : ${r.movesMissing} Pokémon sans attaques (ex. ${r.movesMissingSample.join(', ')}).`)
    if (r.flavorMissing) lines.push(`- ${r.n.fr} : ${r.flavorMissing} Pokémon sans description du Pokédex.`)
  }
  lines.push('')
  return lines.join('\n')
}

// Exécution directe uniquement (les tests importent parseCsv)
if (import.meta.url === pathToFileURL(process.argv[1]).href) main()
