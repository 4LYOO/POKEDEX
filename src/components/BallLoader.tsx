import { useState } from 'react'
import { Ball } from './balls/Ball'
import { pickBall } from './balls/pick'
import styles from './BallLoader.module.css'

/** Indicateur de chargement réutilisé partout. */
export function BallLoader({ size = 48, label }: { size?: number; label?: string }) {
  const [kind] = useState(pickBall)
  return (
    <div className={styles.loader} role="status" aria-live="polite">
      <Ball kind={kind} size={size} className={styles.ball} buttonClassName={styles.btn} />
      <span className={label ? undefined : 'visually-hidden'}>{label ?? 'Chargement…'}</span>
    </div>
  )
}
