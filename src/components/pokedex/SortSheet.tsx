import { useState } from 'react'
import { effectiveSortKey, type Sort, type SortKey } from '../../data/filter'
import { SORT_LABELS } from '../../data/labels'
import { IconCheck } from '../icons'
import { Sheet, sheetStyles as s } from '../ui/Sheet'
import styles from './pokedex.module.css'

type Props = { sort: Sort; setSort: (s: Sort) => void; hasRegional: boolean; onClose: () => void }

export function SortSheet({ sort, setSort, hasRegional, onClose }: Props) {
  const [closeSignal, setCloseSignal] = useState(0)
  const current = effectiveSortKey(sort, hasRegional)
  const keys = (Object.keys(SORT_LABELS) as Exclude<SortKey, 'auto'>[]).filter((k) => k !== 'regional' || hasRegional)
  const keyOf = (k: string): SortKey => (/^\d$/.test(k) ? (Number(k) as SortKey) : (k as SortKey))

  return (
    <Sheet title="Trier" onClose={onClose} closeSignal={closeSignal}>
      <div className={styles.segment} role="radiogroup" aria-label="Ordre">
        {([1, -1] as const).map((d) => (
          <button key={d} role="radio" aria-checked={sort.dir === d} onClick={() => setSort({ ...sort, dir: d })}>
            {d === 1 ? 'Croissant' : 'Décroissant'}
          </button>
        ))}
      </div>
      <div className={s.group}>
        {keys.map((k) => {
          const active = String(current) === String(k)
          return (
            <button
              key={k}
              className={s.row}
              data-active={active || undefined}
              onClick={() => {
                const key = keyOf(String(k))
                // Les stats se classent d'abord des plus hautes aux plus basses
                const dir = typeof key === 'number' || key === 'total' || key === 'weight' || key === 'height' ? -1 : 1
                setSort({ key, dir: active ? sort.dir : dir })
                setCloseSignal((n) => n + 1)
              }}
            >
              <span>{SORT_LABELS[k]}</span>
              {active && <IconCheck className={s.check} />}
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}
