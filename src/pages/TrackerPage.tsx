import { Ball } from '../components/balls/Ball'
import { PageTitle } from '../components/ui/PageTitle'
import styles from './pages.module.css'

export function TrackerPage() {
  return (
    <>
      <PageTitle code="03">Suivi</PageTitle>
      <p className={styles.subtitle}>Vus, capturés et shiny, jeu par jeu.</p>
      <div className={`glass hud ${styles.empty}`}>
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
