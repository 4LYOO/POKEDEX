import type { Core, Pokemon, TypeChart } from './schema'

/** Types d'un Pokémon dans une génération donnée (ex. Mélofée : Normal avant la 6e). */
export function typesInGen(p: Pokemon, gen: number): number[] {
  const past = p.tp?.filter((x) => x.until >= gen).sort((a, b) => a.until - b.until)[0]
  return past ? past.t : p.t
}

/** Table des types applicable à une génération (Gen 1, Gen 2-5, Gen 6+). */
export function chartForGen(core: Pick<Core, 'typeCharts'>, gen: number): TypeChart {
  return gen <= 1 ? core.typeCharts['1'] : gen <= 5 ? core.typeCharts['2'] : core.typeCharts['6']
}

/** Multiplicateur d'une attaque d'un type contre une combinaison de types défensifs. */
export function effectiveness(chart: TypeChart, attack: number, defense: number[]): number {
  return defense.reduce((acc, d) => acc * (chart.m[attack]?.[d] ?? 1), 1)
}

/** Stats de base dans une génération donnée (ex. Pikachu avait 50 en Déf avant la 6e). */
export function statsInGen(p: Pokemon, gen: number): number[] {
  const stats = [...p.s]
  // Les changements les plus récents s'appliquent en dernier : on part des plus anciens « until »
  const past = (p.stp ?? []).filter((x) => x.until >= gen).sort((a, b) => b.until - a.until)
  for (const change of past)
    for (const [k, v] of Object.entries(change.s)) {
      const i = Number(k)
      if (i >= 0 && i < 6) stats[i] = v
    }
  return stats
}
