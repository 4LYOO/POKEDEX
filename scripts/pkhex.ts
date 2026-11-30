/**
 * Lieux de capture absents de PokéAPI (Diamant Étincelant / Perle Scintillante, Légendes Arceus,
 * Écarlate / Violet et leurs DLC, Légendes Z-A), lus dans les tables de rencontre extraites des jeux
 * et publiées par PKHeX (kwsch/PKHeX, commit figé dans data/source.json).
 *
 * Seuls des fichiers de données sont lus (tables binaires .pkl et noms de lieux .txt) ; aucun code
 * tiers n'est exécuté. Formats décrits dans PKHeX.Core/Legality (BinLinkerAccessor, EncounterArea*).
 *
 * Limites de la source, signalées dans l'appli :
 * - pas de taux d'apparition ;
 * - Écarlate et Violet partagent une seule table (les exclusivités de version ne sont pas distinguées).
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = process.cwd()
const DIR = join(ROOT, '.cache/pkhex')
const RES = 'PKHeX.Core/Resources'
const FILES = [
  `${RES}/legality/wild/Gen8/encounter_bd.pkl`,
  `${RES}/legality/wild/Gen8/encounter_sp.pkl`,
  `${RES}/legality/wild/Gen8/encounter_bd_underground.pkl`,
  `${RES}/legality/wild/Gen8/encounter_sp_underground.pkl`,
  `${RES}/legality/wild/Gen8/encounter_la.pkl`,
  `${RES}/legality/wild/Gen9/encounter_wild_paldea.pkl`,
  `${RES}/legality/wild/Gen9/encounter_za.pkl`,
  `${RES}/legality/wild/Gen9/encounter_hyperspace_za.pkl`,
  ...['gen8b/text_bdsp', 'gen8a/text_la', 'gen9/text_sv', 'gen9a/text_za'].flatMap((f) => [`${RES}/text/locations/${f}_00000_fr.txt`, `${RES}/text/locations/${f}_00000_en.txt`]),
]

export function ensurePkhex(source: { repo: string; commit: string }) {
  const set = () => execFileSync('git', ['-C', DIR, 'sparse-checkout', 'set', '--no-cone', ...FILES.map((f) => `/${f}`)], { stdio: 'inherit' })
  if (!existsSync(join(DIR, '.git'))) {
    mkdirSync(join(ROOT, '.cache'), { recursive: true })
    console.log('Téléchargement des tables de rencontre (PKHeX)…')
    execFileSync('git', ['clone', '--quiet', '--filter=blob:none', '--sparse', '--no-checkout', source.repo, DIR], { stdio: 'inherit' })
    set()
  }
  const head = execFileSync('git', ['-C', DIR, 'rev-parse', 'HEAD']).toString().trim()
  if (head !== source.commit || !FILES.every((f) => existsSync(join(DIR, f)))) {
    set()
    try {
      execFileSync('git', ['-C', DIR, 'checkout', '--quiet', source.commit], { stdio: 'inherit' })
    } catch {
      execFileSync('git', ['-C', DIR, 'fetch', '--quiet', '--depth', '1', 'origin', source.commit], { stdio: 'inherit' })
      execFileSync('git', ['-C', DIR, 'checkout', '--quiet', source.commit], { stdio: 'inherit' })
    }
  }
}

// ---------------------------------------------------------------- Lecture binaire

/** Conteneur « BinLinker » : identifiant (2 octets), nombre d'entrées, puis table de positions (u32 ou u16). */
export function binLinker(data: Uint8Array, wide: boolean): Uint8Array[] {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const count = view.getUint16(2, true)
  const size = wide ? 4 : 2
  const at = (i: number) => (wide ? view.getUint32(4 + i * size, true) : view.getUint16(4 + i * size, true))
  return Array.from({ length: count }, (_, i) => data.subarray(at(i), at(i + 1)))
}

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8)

export type Slot = { species: number; form: number; min: number; max: number; alpha?: boolean; type?: number }
export type Area = { locations: number[]; type: number; slots: Slot[] }

/** Diamant Étincelant / Perle Scintillante (EncounterArea8b). */
export function areas8b(entry: Uint8Array): Area {
  const slots: Slot[] = []
  for (let o = 4; o + 4 <= entry.length; o += 4) {
    const raw = u16(entry, o)
    slots.push({ species: raw & 0x3ff, form: raw >> 11, min: entry[o + 2], max: entry[o + 3] })
  }
  return { locations: [u16(entry, 0)], type: entry[2], slots }
}

/** Légendes Arceus (EncounterArea8a). */
export function areas8a(entry: Uint8Array): Area {
  const n = entry[0]
  const locations = [...entry.subarray(1, 1 + n)]
  let o = n + 1
  o += o & 1
  const type = entry[o]
  const count = entry[o + 1]
  const slots: Slot[] = []
  for (let i = 0; i < count; i++) {
    const s = o + 2 + i * 8
    slots.push({ species: u16(entry, s), form: entry[s + 2], alpha: entry[s + 3] !== 0, min: entry[s + 4], max: entry[s + 5] })
  }
  return { locations, type, slots }
}

/** Écarlate / Violet (EncounterArea9) : lieu de rencontre (octet 0). */
export function areas9(entry: Uint8Array): Area {
  const slots: Slot[] = []
  for (let o = 4; o + 8 <= entry.length; o += 8) slots.push({ species: u16(entry, o), form: entry[o + 2], min: entry[o + 4], max: entry[o + 5] })
  return { locations: [entry[0]], type: 0, slots }
}

/** Légendes Z-A (EncounterArea9a). */
export function areas9a(entry: Uint8Array, type: number): Area {
  const slots: Slot[] = []
  for (let o = 4; o + 8 <= entry.length; o += 8)
    slots.push({ species: u16(entry, o), form: entry[o + 2], min: entry[o + 4], max: entry[o + 5], alpha: entry[o + 6] === 1 })
  return { locations: [u16(entry, 0)], type, slots }
}

// ---------------------------------------------------------------- Méthodes et conditions

/** Méthodes ajoutées aux libellés de PokéAPI (identifiants ≥ 900). */
export const EXTRA_METHODS: Record<number, { fr: string; en: string }> = {
  901: { fr: 'Pokémon sauvages', en: 'Wild Pokémon' },
  902: { fr: 'Distorsion spatio-temporelle', en: 'Space-time distortion' },
  903: { fr: 'Éléments du décor (arbres, minerais…)', en: 'Landmarks (trees, ore…)' },
  904: { fr: 'Apparition massive', en: 'Mass outbreak' },
  905: { fr: 'Apparition massive exceptionnelle', en: 'Massive mass outbreak' },
  906: { fr: 'Grands Souterrains', en: 'Grand Underground' },
}
export const ALPHA_CONDITION = 9001
export const EXTRA_CONDITIONS: Record<number, { fr: string; en: string }> = { [ALPHA_CONDITION]: { fr: 'Baron', en: 'Alpha' } }

// Méthodes de PokéAPI : 1 herbes, 2/3/4 cannes, 5 surf, 6 éclate-roc, 55 arbre à miel
const BDSP_METHOD: Record<number, number> = { 0: 901, 1: 1, 2: 5, 3: 2, 4: 3, 5: 4, 6: 6, 7: 901, 8: 55 }
const LA_METHOD: Record<number, number> = { 0: 901, 1: 902, 2: 903, 3: 904, 4: 905 }

// ---------------------------------------------------------------- Assemblage

export type PkhexInput = {
  /** (espèce nationale, index de forme du jeu) → Pokémon PokéAPI */
  pokemonOf: (species: number, form: number) => number | null
  regionOf: (key: string) => string | null
}

type Tuple = number[] // [zone, méthode, min, max, taux, ...conditions]

export type PkhexResult = {
  commit: string
  /** clé de version PokéAPI → Pokémon → rencontres */
  byVersion: Map<string, Map<number, Tuple[]>>
  areas: Record<number, { l: number }>
  locations: Record<number, { n: { fr: string; en: string }; r?: string | null }>
  unknown: string[]
  /** Jeux dont Écarlate et Violet sont confondus */
  merged: string[]
}

export function buildPkhexEncounters(commit: string, input: PkhexInput): PkhexResult {
  const bin = (f: string) => new Uint8Array(readFileSync(join(DIR, RES, 'legality/wild', f)))
  const names = (file: string) => {
    const read = (lang: string) => readFileSync(join(DIR, RES, 'text/locations', `${file}_00000_${lang}.txt`), 'utf8').replace(/\r/g, '').split('\n')
    return { fr: read('fr'), en: read('en') }
  }
  const byVersion = new Map<string, Map<number, Map<string, Tuple>>>()
  const areas: PkhexResult['areas'] = {}
  const locations: PkhexResult['locations'] = {}
  const unknown = new Set<string>()
  const sameName = new Map<string, number>()

  const add = (versions: string[], game: number, texts: { fr: string[]; en: string[] }, region: string | null, area: Area, method: number) => {
    for (const loc of area.locations) {
      const fr = texts.fr[loc]?.trim()
      const en = texts.en[loc]?.trim()
      if (!fr) continue
      // Identifiants synthétiques, distincts de ceux de PokéAPI ; un même nom (ex. les zones du
      // Grand Marais) n'est affiché qu'une fois
      const nameKey = `${game}:${fr}`
      const id = sameName.get(nameKey) ?? 100000 + game * 1000 + loc
      sameName.set(nameKey, id)
      areas[id] = { l: id }
      locations[id] = { n: { fr, en: en || fr }, r: region }
      for (const s of area.slots) {
        const pid = input.pokemonOf(s.species, s.form)
        if (!pid) {
          unknown.add(`${s.species}-${s.form}`)
          continue
        }
        const conds = s.alpha ? [ALPHA_CONDITION] : []
        const key = `${id}:${method}:${conds.join('.')}`
        for (const v of versions) {
          const byV = byVersion.get(v) ?? new Map<number, Map<string, Tuple>>()
          const byP = byV.get(pid) ?? new Map<string, Tuple>()
          const prev = byP.get(key)
          if (prev) {
            prev[2] = Math.min(prev[2], s.min)
            prev[3] = Math.max(prev[3], s.max)
          } else byP.set(key, [id, method, s.min, s.max, 0, ...conds])
          byV.set(pid, byP)
          byVersion.set(v, byV)
        }
      }
    }
  }

  // Diamant Étincelant / Perle Scintillante
  const bdsp = names('gen8b/text_bdsp')
  const sinnoh = input.regionOf('sinnoh')
  for (const [file, version] of [
    ['bd', 'brilliant-diamond'],
    ['sp', 'shining-pearl'],
  ]) {
    for (const e of binLinker(bin(`Gen8/encounter_${file}.pkl`), true)) {
      const a = areas8b(e)
      add([version], 1, bdsp, sinnoh, a, BDSP_METHOD[a.type] ?? 901)
    }
    for (const e of binLinker(bin(`Gen8/encounter_${file}_underground.pkl`), true)) add([version], 1, bdsp, sinnoh, areas8b(e), 906)
  }

  // Légendes Arceus
  const la = names('gen8a/text_la')
  for (const e of binLinker(bin('Gen8/encounter_la.pkl'), true)) {
    const a = areas8a(e)
    add(['legends-arceus'], 2, la, input.regionOf('hisui'), a, LA_METHOD[a.type] ?? 901)
  }

  // Écarlate / Violet : Paldea (< 132), Kitakami (132–171), Myrtille (≥ 172)
  const sv = names('gen9/text_sv')
  for (const e of binLinker(bin('Gen9/encounter_wild_paldea.pkl'), true)) {
    const a = areas9(e)
    const loc = a.locations[0]
    const [versions, region] =
      loc < 132
        ? [['scarlet', 'violet'], 'paldea']
        : loc < 172
          ? [['the-teal-mask-scarlet', 'the-teal-mask-violet'], 'kitakami']
          : [['the-indigo-disk-scarlet', 'the-indigo-disk-violet'], 'blueberry']
    add(versions, 3, sv, input.regionOf(region), a, 901)
  }

  // Légendes Z-A (Illumis) et Méga-Dimension (hyperespace)
  const za = names('gen9a/text_za')
  for (const e of binLinker(bin('Gen9/encounter_za.pkl'), false)) add(['legends-za'], 4, za, input.regionOf('kalos'), areas9a(e, 0), 901)
  for (const e of binLinker(bin('Gen9/encounter_hyperspace_za.pkl'), false)) add(['mega-dimension'], 4, za, input.regionOf('kalos'), areas9a(e, 1), 901)

  return {
    commit,
    byVersion: new Map([...byVersion].map(([v, m]) => [v, new Map([...m].map(([pid, t]) => [pid, [...t.values()]]))])),
    areas,
    locations,
    unknown: [...unknown].sort(),
    merged: ['scarlet-violet', 'the-teal-mask', 'the-indigo-disk'],
  }
}
