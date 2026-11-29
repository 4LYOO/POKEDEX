import type { CSSProperties } from 'react'
import { Ball, type BallKind } from './Ball'
import styles from './BallCurtain.module.css'

export type CurtainPhase =
  | 'appear' | 'shake' | 'hold' | 'click' | 'open'
  | 'closing' | 'closed' | 'opening' | 'fade'

type Props = {
  kind: BallKind
  phase: CurtainPhase
  size?: number
  openDuration?: number
  passive?: boolean
  onClick?: () => void
  onAnimationEnd?: () => void
}

/**
 * Deux panneaux plein écran ; chacun contient une copie de la Ball
 * centrée sur la jointure, de sorte que la Ball se coupe en deux à l'ouverture.
 */
export function BallCurtain({ kind, phase, size = 150, openDuration, passive, onClick, onAnimationEnd }: Props) {
  const style = { '--size': `${size}px`, '--open-dur': openDuration ? `${openDuration}ms` : undefined } as CSSProperties
  const ball = (
    <div className={styles.ballWrap}>
      <div className={styles.ball}>
        <Ball kind={kind} size="100%" buttonClassName={styles.btn} />
      </div>
    </div>
  )
  return (
    <div
      className={styles.overlay}
      data-phase={phase}
      data-passive={passive ? 'true' : undefined}
      style={style}
      onClick={onClick}
      aria-hidden
    >
      <div className={`${styles.half} ${styles.top}`} onAnimationEnd={(e) => e.target === e.currentTarget && onAnimationEnd?.()}>
        {ball}
      </div>
      <div className={`${styles.half} ${styles.bottom}`}>{ball}</div>
    </div>
  )
}
