import { TYPE_NAMES, typeColor, type TypeId } from '../../data/types'
import styles from './ui.module.css'

export function TypeChip({ type, size = 'md' }: { type: TypeId; size?: 'sm' | 'md' }) {
  return (
    <span className={styles.typeChip} data-size={size} style={{ ['--t' as string]: typeColor(type) }}>
      {TYPE_NAMES[type].fr}
    </span>
  )
}
