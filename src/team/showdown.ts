import type { Core, Names, Pokemon } from '../data/schema'
import { normalize } from '../lib/text'
import { abilitiesInGen } from '../data/fiche'
import { uid, type Member } from './model'
import type { GameRules } from './rules'

/**
 * Format texte de Pokémon Showdown (noms anglais), par copier-coller.
 * L'import accepte aussi les noms français.
 */
export type Named = { id: number; n: Names }
export type Lookups = { moves: Named[]; items: Named[] }

const STAT_KEYS = ['HP', 'Atk', 'Def', 'SpA', 'SpD', 'Spe']
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const key = (s: string) => normalize(s).replace(/ /g, '')

/** Nom Showdown d'une variété : « Garchomp », « Raichu-Alola », « Charizard-Mega-X ». */
export function showdownName(core: Core, p: Pokemon): string {
  const s = core.species.find((x) => x.id === p.sp)!
  if (p.def) return s.n.en
  const suffix = p.key.startsWith(`${s.key}-`) ? p.key.slice(s.key.length + 1) : p.key
  return `${s.n.en}-${suffix.split('-').map(cap).join('-')}`
}

// ---------------------------------------------------------------- Export

export function exportShowdown(core: Core, members: Member[], L: Lookups, rules: GameRules): string {
  const name = (list: Named[], id: number | null) => (id === null ? null : (list.find((x) => x.id === id)?.n.en ?? null))
  return members
    .map((m) => {
      const p = core.pokemon.find((x) => x.id === m.pokemonId)!
      const s = core.species.find((x) => x.id === p.sp)!
      const species = showdownName(core, p)
      let head = m.nickname && m.nickname !== s.n.fr && m.nickname !== s.n.en ? `${m.nickname} (${species})` : species
      if (rules.gender && m.gender !== 'N' && s.gender > 0 && s.gender < 8) head += ` (${m.gender})`
      const item = rules.items ? name(L.items, m.item) : null
      if (item) head += ` @ ${item}`
      const lines = [head]
      if (rules.abilities && m.ability !== null) lines.push(`Ability: ${core.abilityNames[m.ability]?.en ?? ''}`)
      const level = rules.fixedLevel ?? m.level
      if (level !== 100) lines.push(`Level: ${level}`)
      if (rules.shiny && m.shiny) lines.push('Shiny: Yes')
      if (rules.tera && m.tera !== null) lines.push(`Tera Type: ${core.types.find((t) => t.id === m.tera)?.n.en}`)
      // Champions : Showdown note les points de stats sur la ligne « EVs »
      if (rules.training === 'ev' || rules.training === 'sp') {
        const evs = m.evs.map((v, i) => (v ? `${v} ${STAT_KEYS[i]}` : null)).filter(Boolean)
        if (evs.length) lines.push(`EVs: ${evs.join(' / ')}`)
      }
      const nature = rules.natures ? core.natures.find((n) => n.id === m.nature) : undefined
      if (nature) lines.push(`${nature.n.en} Nature`)
      if (rules.ivMax === 31 && !rules.fixedIvs) {
        const ivs = m.ivs.map((v, i) => (v !== 31 ? `${v} ${STAT_KEYS[i]}` : null)).filter(Boolean)
        if (ivs.length) lines.push(`IVs: ${ivs.join(' / ')}`)
      }
      for (const mv of m.moves) if (mv !== null) lines.push(`- ${name(L.moves, mv) ?? '?'}`)
      return lines.join('\n')
    })
    .join('\n\n')
}

// ---------------------------------------------------------------- Import

export type ImportResult = { members: Member[]; warnings: string[] }

function index(entries: [string[], number][]) {
  const map = new Map<string, number>()
  for (const [names, id] of entries) for (const n of names) if (n && !map.has(key(n))) map.set(key(n), id)
  return map
}

export function importShowdown(core: Core, text: string, L: Lookups, rules: GameRules): ImportResult {
  const pokemonIndex = index(
    core.pokemon.flatMap((p) => {
      const s = core.species.find((x) => x.id === p.sp)!
      const names = [showdownName(core, p), p.key, p.n?.en ?? '', p.n?.fr ?? '']
      if (p.def) names.push(s.n.en, s.n.fr)
      return [[names, p.id] as [string[], number]]
    }),
  )
  const moveIndex = index(L.moves.map((m) => [[m.n.en, m.n.fr], m.id]))
  const itemIndex = index(L.items.map((m) => [[m.n.en, m.n.fr], m.id]))
  const abilityIndex = index(Object.entries(core.abilityNames).map(([id, n]) => [[n.en, n.fr], Number(id)]))
  const natureIndex = index(core.natures.map((n) => [[n.n.en, n.n.fr], n.id]))
  const typeIndex = index(core.types.map((t) => [[t.n.en, t.n.fr], t.id]))

  const warnings: string[] = []
  const members: Member[] = []
  const blocks = text.replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)

  for (const block of blocks) {
    if (members.length >= 6) {
      warnings.push('Plus de 6 Pokémon : les suivants sont ignorés.')
      break
    }
    const [first, ...rest] = block.split('\n').map((l) => l.trim())
    // « Surnom (Espèce) (M) @ Objet »
    const [left, itemText] = first.split(/\s+@\s+/)
    let head = left.trim()
    let gender: Member['gender'] | null = null
    const g = head.match(/\s*\((M|F)\)\s*$/)
    if (g) {
      gender = g[1] as 'M' | 'F'
      head = head.slice(0, g.index).trim()
    }
    let nickname = ''
    let speciesText = head
    const nick = head.match(/^(.*)\s+\(([^()]+)\)$/)
    if (nick) {
      nickname = nick[1].trim()
      speciesText = nick[2].trim()
    }
    const pokemonId = pokemonIndex.get(key(speciesText))
    if (!pokemonId) {
      warnings.push(`Pokémon inconnu : « ${speciesText} »`)
      continue
    }
    const p = core.pokemon.find((x) => x.id === pokemonId)!
    const s = core.species.find((x) => x.id === p.sp)!
    const max = rules.ivMax
    const m: Member = {
      uid: uid(),
      pokemonId,
      nickname,
      level: 100,
      gender: gender ?? (s.gender < 0 ? 'N' : s.gender === 8 ? 'F' : 'M'),
      shiny: false,
      ability: rules.abilities ? (abilitiesInGen(p, rules.gen)[0]?.[0] ?? null) : null,
      item: null,
      nature: null,
      evs: [0, 0, 0, 0, 0, 0],
      ivs: [max, max, max, max, max, max],
      moves: [],
      tera: null,
      mega: null,
      gmax: false,
    }
    if (itemText && rules.items) {
      const id = itemIndex.get(key(itemText))
      if (id) m.item = id
      else warnings.push(`${speciesText} : objet inconnu « ${itemText.trim()} »`)
    }
    const stats = (text: string, target: number[]) => {
      for (const part of text.split('/')) {
        const [v, stat] = part.trim().split(/\s+/)
        const i = STAT_KEYS.findIndex((k) => k.toLowerCase() === stat?.toLowerCase())
        if (i >= 0) target[i] = Number(v) || 0
      }
    }
    for (const line of rest) {
      if (line.startsWith('-')) {
        const name = line.replace(/^-\s*/, '').split('/')[0].trim()
        const id = moveIndex.get(key(name.replace(/^Hidden Power\s+\w+$/i, 'Hidden Power')))
        if (id && m.moves.length < 4) m.moves.push(id)
        else if (!id) warnings.push(`${speciesText} : attaque inconnue « ${name} »`)
        continue
      }
      const [label, ...valueParts] = line.split(':')
      const value = valueParts.join(':').trim()
      const l = label.trim().toLowerCase()
      if (l === 'ability') {
        const id = abilityIndex.get(key(value))
        if (id && rules.abilities) m.ability = id
        else if (!id) warnings.push(`${speciesText} : talent inconnu « ${value} »`)
      } else if (l === 'level') m.level = Math.max(1, Math.min(100, Number(value) || 100))
      else if (l === 'shiny') m.shiny = /^yes$/i.test(value)
      else if (l === 'tera type') m.tera = typeIndex.get(key(value)) ?? null
      else if (l === 'evs') stats(value, m.evs)
      else if (l === 'ivs') stats(value, m.ivs)
      else if (/ nature$/i.test(line)) {
        const id = natureIndex.get(key(line.replace(/ nature$/i, '')))
        if (id) m.nature = id
      }
    }
    if (rules.training === 'sp') m.evs = m.evs.map((v) => Math.min(v, 32))
    while (m.moves.length < 4) m.moves.push(null)
    members.push(m)
  }
  return { members, warnings }
}
