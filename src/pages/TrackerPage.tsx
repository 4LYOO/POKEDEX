import { Ball } from '../components/balls/Ball'
import styles from './pages.module.css'

export function TrackerPage() {
  return (
    <>
      <h1 className={styles.title}>Suivi</h1>
      <p className={styles.subtitle}>Vus, capturés et shiny, jeu par jeu.</p>
      <div className={`glass ${styles.empty}`}>
        <Ball kind="ultra" size={64} />
        <h2>Bientôt disponible</h2>
        <p>Le suivi de capture par Pokédex régional arrive à l'étape 8.</p>
        <div style={{ width: '100%', maxWidth: 280 }}>
          <div className={styles.progress} aria-hidden>
            <span style={{ width: '0%' }} />
          </div>
        </div>
      </div>
    </>
  )
}
