import { useMemo } from 'react'
import { applyFilters, DEFAULT_SORT, type Entry } from '../data/filter'
import { gameContext, type GameContext } from '../data/games'
import { useEntries, useLearnsets } from '../data/hooks'
import type { Core } from '../data/schema'
import type { Team } from './model'
import { gameRules, type GameRules } from './rules'

/** Contexte de jeu d'une équipe : sans contrainte régionale, tous les Pokémon présents dans le jeu. */
export function teamContext(core: Core, team: Team): { ctx: GameContext; rules: GameRules } {
  const base = gameContext(core, team.gameKey, true)
  const ctx = team.constraints.regionalOnly ? base : { ...base, dexes: [] }
  return { ctx, rules: gameRules(team.gameKey, base.gen) }
}

/** Jeu (clé de learnset) à utiliser pour les attaques : celui de l'équipe, sinon le plus récent où l'espèce figure. */
export function learnsetKeysFor(core: Core, team: Team, speciesDex: Record<number, number> | undefined): string[] {
  const game = core.games.find((g) => g.key === team.gameKey)
  if (game) return [game.parent ?? game.key]
  const dexes = new Set(Object.keys(speciesDex ?? {}).map(Number))
  const main = core.games.filter((g) => !g.parent && !g.japanOnly && !g.spinOff).sort((a, b) => b.order - a.order)
  const found = main.find((g) => (g.dexes ?? []).some((d) => dexes.has(d)) || core.games.some((x) => x.parent === g.key && (x.dexes ?? []).some((d) => dexes.has(d))))
  return [(found ?? main[0]).key]
}

/**
 * Restriction du sélecteur de membres : contraintes de l'équipe, clause d'espèce,
 * et présence dans le jeu (learnset du jeu) quand le Pokédex régional n'est pas imposé.
 */
export function useTeamAllowed(core: Core | null, team: Team | null | undefined, replacingIndex: number) {
  const entries = useEntries()
  const ctxInfo = core && team ? teamContext(core, team) : null
  const needsLearnset = !!(team && ctxInfo?.ctx.game && !team.constraints.regionalOnly)
  const { data: learnsets } = useLearnsets(needsLearnset ? ctxInfo!.ctx.learnsetKeys : [])

  return useMemo(() => {
    if (!core || !team || !ctxInfo) return null
    if (needsLearnset && !learnsets) return null
    const c = team.constraints
    const inGame = needsLearnset ? new Set(learnsets!.flatMap((ls) => Object.keys(ls.p).map(Number))) : null
    const defaultOf = new Map(core.pokemon.filter((p) => p.def).map((p) => [p.sp, p.id]))
    const snapshot = c.filters
      ? new Set(applyFilters({ entries, filters: { ...c.filters, query: '' }, sort: DEFAULT_SORT, ctx: ctxInfo.ctx, moveLearners: null }).map((r) => r.e.p.id))
      : null
    const taken = new Set(team.members.filter((_, i) => i !== replacingIndex).map((m) => core.pokemon.find((p) => p.id === m.pokemonId)?.sp))
    return (e: Entry) => {
      if (c.excludeLegendary && e.s.legendary) return false
      if (c.excludeMythical && e.s.mythical) return false
      if (c.excludeParadox && e.s.paradox) return false
      if (c.speciesClause && taken.has(e.s.id)) return false
      if (snapshot && !snapshot.has(e.p.id)) return false
      // Formes sans attaques propres (Méga, Gigamax…) : présentes si la forme de base l'est
      if (inGame && !inGame.has(e.p.id) && !inGame.has(defaultOf.get(e.s.id) ?? -1)) return false
      return true
    }
  }, [core, team, entries, learnsets, needsLearnset, replacingIndex])
}
