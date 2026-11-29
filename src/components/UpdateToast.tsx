import { useState } from 'react'
import { useUpdate } from '../state/update'
import styles from './layout.module.css'

/** Bandeau discret quand une nouvelle version est prête. */
export function UpdateToast() {
  const { status, apply } = useUpdate()
  const [dismissed, setDismissed] = useState(false)
  if (status !== 'ready' || dismissed) return null
  return (
    <div className={`glass hud ${styles.toast}`} role="status">
      <span className={styles.toastText}>
        <span className="led" data-color="green" data-blink aria-hidden />
        Nouvelle version disponible
      </span>
      <button className={styles.toastLater} onClick={() => setDismissed(true)}>
        Plus tard
      </button>
      <button className={styles.toastAction} onClick={apply}>
        Mettre à jour
      </button>
    </div>
  )
}
