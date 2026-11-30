import { TYPE_NAMES, typeColor, type TypeId } from '../../data/types'
import styles from './ui.module.css'

/** Pastille de type. Type inconnu (ex. « ??? » de Malédiction avant la Gén. 5) : pastille neutre « ??? ». */
export function TypeChip({ type, size = 'md' }: { type: TypeId | undefined; size?: 'sm' | 'md' }) {
  const known = type !== undefined && TYPE_NAMES[type]
  return (
    <span className={styles.typeChip} data-size={size} style={{ ['--t' as string]: known ? typeColor(type!) : '#68a090' }}>
      {known ? TYPE_NAMES[type!].fr : '???'}
    </span>
  )
}
