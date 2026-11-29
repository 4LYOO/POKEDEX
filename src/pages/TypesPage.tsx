import { TYPE_NAMES, type TypeId } from '../data/types'
import { TypeChip } from '../components/ui/TypeChip'
import styles from './pages.module.css'

export function TypesPage() {
  return (
    <>
      <h1 className={styles.title}>Types</h1>
      <p className={styles.subtitle}>La table des efficacités par génération et le calculateur arrivent à l'étape 5.</p>
      <div className={styles.typeGrid}>
        {(Object.keys(TYPE_NAMES) as TypeId[]).map((t) => (
          <TypeChip key={t} type={t} />
        ))}
      </div>
    </>
  )
}
