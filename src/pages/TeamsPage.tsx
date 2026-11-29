import { Ball } from '../components/balls/Ball'
import styles from './pages.module.css'

export function TeamsPage() {
  return (
    <>
      <h1 className={styles.title}>Équipes</h1>
      <div className={`glass ${styles.empty}`}>
        <Ball kind="great" size={64} />
        <h2>Aucune équipe</h2>
        <p>Le team builder complet (équipes par jeu, EV/IV, attaques, analyse, import Showdown) arrive aux étapes 6 et 7.</p>
        <button className={styles.primary} disabled>
          Créer une équipe
        </button>
      </div>
    </>
  )
}
