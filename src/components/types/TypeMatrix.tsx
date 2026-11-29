import { effectiveness } from '../../data/logic'
import type { TypeChart } from '../../data/schema'
import { TYPE_ABBR, TYPE_NAMES, typeKey } from '../../data/types'
import styles from './types.module.css'

const LABEL: Record<string, string> = { '2': '2', '0.5': '½', '0': '0' }

/**
 * Table complète : lignes = type de l'attaque, colonnes = type du Pokémon qui la subit.
 * Les en-têtes ouvrent le calculateur correspondant.
 */
export function TypeMatrix({ chart, onAttack, onDefense }: { chart: TypeChart; onAttack: (t: number) => void; onDefense: (t: number) => void }) {
  return (
    <div className={styles.matrixScroll} data-noswipe>
      <table className={styles.matrix}>
        <thead>
          <tr>
            <th className={styles.corner}>
              <div className={styles.cornerInner}>
                <span>Déf. →</span>
                <span>Att. ↓</span>
              </div>
            </th>
            {chart.types.map((d) => {
              const key = typeKey(d)
              return (
                <th key={d} scope="col">
                  <button
                    className={styles.head}
                    style={{ ['--t' as string]: `var(--type-${key})` }}
                    onClick={() => onDefense(d)}
                    aria-label={`Défense : ${TYPE_NAMES[key].fr}`}
                  >
                    {TYPE_ABBR[key]}
                  </button>
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {chart.types.map((a) => {
            const key = typeKey(a)
            return (
              <tr key={a}>
                <th scope="row">
                  <button
                    className={`${styles.head} ${styles.rowHead}`}
                    style={{ ['--t' as string]: `var(--type-${key})` }}
                    onClick={() => onAttack(a)}
                    aria-label={`Attaque : ${TYPE_NAMES[key].fr}`}
                  >
                    {TYPE_NAMES[key].fr}
                  </button>
                </th>
                {chart.types.map((d) => {
                  const m = effectiveness(chart, a, [d])
                  return (
                    <td key={d} className={styles.cell} data-m={m} title={`${TYPE_NAMES[key].fr} contre ${TYPE_NAMES[typeKey(d)].fr} : ×${m}`}>
                      {LABEL[String(m)] ?? ''}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
