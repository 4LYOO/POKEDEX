import type { Pokemon } from './schema'

/**
 * Nom court d'une variété dans un sélecteur de formes : nom de forme (« Mode Transe »), « Forme normale » pour la forme
 * par défaut ; nom complet quand deux variétés auraient le même libellé (« Darumacho de Galar Transe »).
 */
export function varietyLabel(v: Pick<Pokemon, 'def' | 'fn' | 'n' | 'key'>, all: Pick<Pokemon, 'def' | 'fn' | 'n' | 'key'>[]): string {
  const short = (x: typeof v) => (x.def ? (x.fn?.fr ?? 'Forme normale') : (x.fn?.fr ?? x.n?.fr ?? x.key))
  const label = short(v)
  return all.filter((x) => short(x) === label).length > 1 ? (v.n?.fr ?? label) : label
}
