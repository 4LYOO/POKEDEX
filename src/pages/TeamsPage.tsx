import { Ball } from '../components/balls/Ball'
import { PageTitle } from '../components/ui/PageTitle'
import styles from './pages.module.css'

export function TeamsPage() {
  return (
    <>
      <PageTitle code="02">Équipes</PageTitle>
      <div className={`glass hud ${styles.empty}`}>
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
