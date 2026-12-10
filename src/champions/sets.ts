import { abilitiesInGen } from '../data/fiche'
import type { Core } from '../data/schema'
import type { Member } from '../team/model'
import { newMember } from '../team/newMember'
import { CHAMPIONS_GEN, CHAMPIONS_RULES, type MetaPokemon } from './meta'

/** Variété de base d'une entrée de la méta (Méga → forme normale) et forme Méga éventuelle. */
export function baseOf(core: Core, id: number): { base: number; mega: number | null } {
  const p = core.pokemon.find((x) => x.id === id)
  if (!p || p.kind !== 'mega') return { base: id, mega: null }
  const def = core.pokemon.find((x) => x.sp === p.sp && x.def)
  return { base: def?.id ?? id, mega: id }
}

/**
 * Set le plus joué d'après la méta : objet, talent, nature et points de stats, 4 attaques les plus jouées.
 * Pour une Méga, le Pokémon reste sous sa forme normale avec la Méga activée (le talent doit être celui de la forme normale).
 */
export function metaSet(core: Core, entry: MetaPokemon, takenItems: Set<number> = new Set()): Partial<Member> {
  const { base, mega } = baseOf(core, entry.id)
  const p = core.pokemon.find((x) => x.id === base)!
  const allowed = new Set(abilitiesInGen(p, CHAMPIONS_GEN).map(([id]) => id))
  const ability = entry.abilities.find(([id]) => allowed.has(id))?.[0]
  const spread = entry.spreads[0]
  return {
    pokemonId: base,
    mega,
    // Clause d'objet : premier objet le plus joué qui n'est pas déjà tenu dans l'équipe
    item: entry.items.find(([id]) => !takenItems.has(id))?.[0] ?? null,
    ...(ability ? { ability } : {}),
    ...(spread ? { nature: spread[0], evs: spread[1].map((v) => Math.min(32, v)) } : {}),
    // Statistiques de tournoi : nature seule (points de stats non publiés)
    ...(!spread && entry.natures?.length ? { nature: entry.natures[0][0] } : {}),
    moves: [...entry.moves.slice(0, 4).map(([id]) => id), null, null, null, null].slice(0, 4),
    level: 50,
    ivs: [31, 31, 31, 31, 31, 31],
  }
}

/** Nouveau membre construit avec le set le plus joué. */
export function memberFromMeta(core: Core, entry: MetaPokemon, takenItems?: Set<number>): Member {
  const set = metaSet(core, entry, takenItems)
  return { ...newMember(core, set.pokemonId!, CHAMPIONS_RULES), ...set }
}

const STAT_SHORT = ['PV', 'Atq', 'Déf', 'SpA', 'SpD', 'Vit']
/** « 32 Atq / 32 Vit / 2 PV » */
export const spreadLabel = (sp: number[]) =>
  sp
    .map((v, i) => [v, i] as const)
    .filter(([v]) => v > 0)
    .sort((a, b) => b[0] - a[0])
    .map(([v, i]) => `${v} ${STAT_SHORT[i]}`)
    .join(' / ') || 'Aucun point'

/** Forme Méga obtenue avec une Méga-Gemme (« charizardite-y » → Méga-Dracaufeu Y), d'après les suffixes X, Y, Z. */
export function megaForItem(core: Core, baseId: number, itemKey: string): number | null {
  const sp = core.pokemon.find((x) => x.id === baseId)?.sp
  const megas = core.pokemon.filter((x) => x.sp === sp && x.kind === 'mega')
  if (!megas.length) return null
  const suffix = itemKey.match(/-([xyz])$/)?.[1]
  const pick = suffix ? megas.find((x) => x.key.endsWith(`-${suffix}`)) : megas.find((x) => !/-[xyz]$/.test(x.key))
  return (pick ?? megas[0]).id
}
