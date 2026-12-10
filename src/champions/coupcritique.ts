/**
 * Données de Coup Critique (www.coupcritique.fr) pour Pokémon Champions, relevées par scripts/build-coupcritique.ts :
 * équipes publiées du règlement en vigueur et sets stratégiques. Seules les données de jeu sont enregistrées ; les
 * textes des auteurs restent sur le site, vers lequel l'appli renvoie (ouverture dans le navigateur).
 */
import { useDataFile } from '../data/hooks'
import type { Core } from '../data/schema'
import type { ChampionsFormat, Member } from '../team/model'
import { newMember } from '../team/newMember'
import { CHAMPIONS_RULES } from './meta'
import { baseOf } from './sets'

export type CCMember = { p: number; item: number | null; ability: number | null; nature: number | null; moves: number[]; sp: number[] }
export type CCTeam = {
  id: number
  name: string
  author: string
  date: string
  format: ChampionsFormat
  regulation: string
  tags: string[]
  certified: boolean
  favorites: number
  members: CCMember[]
}
export type CCSet = {
  id: number
  /** Identifiant de la page Pokémon sur Coup Critique */
  cc: number
  pokemon: number
  name: string
  format: ChampionsFormat
  regulation: string
  items: number[]
  abilities: number[]
  natures: number[]
  moves: number[][]
  sp: number[]
  date: string
}
export type CoupCritique = { updatedAt: string; regulation: string; teams: CCTeam[]; sets: CCSet[] }

export const useCoupCritique = () => useDataFile<CoupCritique>('meta/coupcritique.json')

export const CC_SITE = 'https://www.coupcritique.fr'
export const ccTeamUrl = (id: number) => `${CC_SITE}/entity/teams/${id}`
export const ccPokemonUrl = (cc: number) => `${CC_SITE}/entity/pokemons/${cc}`

/** Archétypes de Coup Critique en clair (« HO » → « Hyper Offense ») */
const TAGS: Record<string, string> = {
  HO: 'Hyper Offense',
  BO: 'Bulky Offense',
  balanced: 'Équilibrée',
  'vent arrière': 'Vent Arrière',
  disto: 'Distorsion',
  distorsion: 'Distorsion',
  rain: 'Pluie',
  sun: 'Soleil',
  sand: 'Sable',
  hail: 'Neige',
  screens: 'Écrans',
  gimmick: 'Originale',
  'psy spam': 'Champ Psychique',
  'grass spam': 'Champ Herbu',
  'electrik spam': 'Champ Électrifié',
  'para spam': 'Paralysie',
  trap: 'Piège',
  gravité: 'Gravité',
  'stack hazards': 'Pièges d’entrée',
  stall: 'Stall',
  sample: 'Exemple',
}
export const tagLabel = (t: string) => TAGS[t] ?? t.charAt(0).toUpperCase() + t.slice(1)

/** Membre d'équipe complet (points de stats compris) depuis un Pokémon d'une équipe Coup Critique. */
export function memberFromCC(core: Core, m: CCMember): Member {
  const { base, mega } = baseOf(core, m.p)
  return {
    ...newMember(core, base, CHAMPIONS_RULES),
    mega,
    item: m.item,
    ...(m.ability ? { ability: m.ability } : {}),
    nature: m.nature,
    moves: [...m.moves, null, null, null, null].slice(0, 4),
    evs: m.sp.map((v) => Math.min(32, v)),
  }
}

/** Set stratégique appliqué : premières options de l'auteur pour chaque champ. */
export function setFromCC(core: Core, s: CCSet): Partial<Member> {
  const { base, mega } = baseOf(core, s.pokemon)
  return {
    pokemonId: base,
    mega,
    item: s.items[0] ?? null,
    ...(s.abilities[0] ? { ability: s.abilities[0] } : {}),
    ...(s.natures[0] ? { nature: s.natures[0] } : {}),
    // Une attaque par emplacement, sans doublon
    moves: s.moves.reduce<(number | null)[]>((acc, opts) => [...acc, opts.find((x) => !acc.includes(x)) ?? null], []).concat([null, null, null, null]).slice(0, 4),
    evs: s.sp.map((v) => Math.min(32, v)),
  }
}

/**
 * Répartition (nature, points de stats) la plus fréquente d'un Pokémon dans les équipes publiées, sinon celle du set
 * stratégique le plus récent du format : complète les statistiques de tournoi, qui n'ont pas les points.
 */
/** Répartitions (nature, points de stats, part) d'un Pokémon dans les équipes Coup Critique du format, de la plus fréquente à la moins fréquente. */
export function ccSpreads(cc: CoupCritique | null | undefined, id: number, format: ChampionsFormat): [number, number[], number][] {
  if (!cc) return []
  const counts = new Map<string, { nature: number; sp: number[]; n: number }>()
  let total = 0
  for (const t of cc.teams)
    if (t.format === format)
      for (const m of t.members)
        if (m.p === id && m.nature && m.sp.some((v) => v > 0)) {
          total++
          const key = `${m.nature}:${m.sp.join('/')}`
          const c = counts.get(key) ?? { nature: m.nature, sp: m.sp, n: 0 }
          c.n++
          counts.set(key, c)
        }
  return [...counts.values()].sort((a, b) => b.n - a.n).map((c) => [c.nature, c.sp, c.n / total])
}

/** Répartition la plus fréquente dans les équipes Coup Critique, sinon celle du set stratégique le plus récent. */
export function ccSpread(cc: CoupCritique | null | undefined, id: number, format: ChampionsFormat): [number, number[], number] | null {
  if (!cc) return null
  const best = ccSpreads(cc, id, format)[0]
  if (best) return best
  const set = cc.sets.filter((s) => s.pokemon === id && s.format === format && s.natures[0] && s.sp.some((v) => v > 0)).sort((a, b) => b.regulation.localeCompare(a.regulation) || b.date.localeCompare(a.date))[0]
  return set ? [set.natures[0], set.sp, 1] : null
}

/**
 * Entrée de méta complétée des répartitions de Coup Critique quand elle n'en a pas (statistiques de tournoi :
 * points de stats non publiés). `spreadSource` indique d'où viennent les répartitions.
 */
export function withCCSpreads<T extends { id: number; spreads: [number, number[], number][] }>(
  entry: T,
  cc: CoupCritique | null | undefined,
  format: ChampionsFormat,
): T & { spreadSource: 'meta' | 'cc' | null } {
  if (entry.spreads.length) return { ...entry, spreadSource: 'meta' }
  const list = ccSpreads(cc, entry.id, format)
  if (list.length) return { ...entry, spreads: list, spreadSource: 'cc' }
  const one = ccSpread(cc, entry.id, format)
  return one ? { ...entry, spreads: [one], spreadSource: 'cc' } : { ...entry, spreadSource: null }
}
