import { TYPE_NAMES, typeKey } from '../../data/types'
import styles from '../pokedex/pokedex.module.css'

type Props = {
  types: number[]
  selected: number[]
  /** Nombre maximal de types sélectionnés (le plus ancien est remplacé) */
  max: number
  onChange: (next: number[]) => void
}

/** Grille de boutons de type, aux couleurs officielles. */
export function TypePicker({ types, selected, max, onChange }: Props) {
  return (
    <div className={styles.typeGrid}>
      {types.map((t) => {
        const pressed = selected.includes(t)
        const key = typeKey(t)
        return (
          <button
            key={t}
            className={styles.typeButton}
            aria-pressed={pressed}
            style={{ ['--t' as string]: `var(--type-${key})` }}
            onClick={() => onChange(pressed ? selected.filter((x) => x !== t) : [...selected, t].slice(-max))}
          >
            {TYPE_NAMES[key].fr}
          </button>
        )
      })}
    </div>
  )
}
