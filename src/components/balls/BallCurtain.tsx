import { useEffect, useState } from 'react'
import { Ball, type BallKind } from './Ball'
import styles from './BallCurtain.module.css'

export type CurtainPhase = 'closing' | 'closed' | 'opening'

function useViewport() {
  const read = () => ({ w: window.innerWidth, h: window.innerHeight })
  const [vp, setVp] = useState(read)
  useEffect(() => {
    const on = () => setVp(read())
    window.addEventListener('resize', on)
    return () => window.removeEventListener('resize', on)
  }, [])
  return vp
}

/**
 * Transition Ball plein écran : la moitié haute de la Ball descend, la moitié basse monte,
 * elles se ferment au centre (le bouton s'allume), puis se rouvrent sur le nouvel écran.
 * La Ball est mise à l'échelle pour remplir tout l'écran.
 */
export function BallCurtain({ kind, phase, openDuration }: { kind: BallKind; phase: CurtainPhase; openDuration?: number }) {
  const { w, h } = useViewport()
  // Échelle : la Ball déborde de l'écran pour le remplir entièrement (plafonnée sur grand écran)
  const u = Math.min(Math.max(w / 200, h / 260), h / 150)
  const ex = w / (2 * u)
  const ey = h / (2 * u)
  const extent = Math.max(ex, ey)

  return (
    <div
      className={styles.overlay}
      data-phase={phase}
      style={openDuration ? ({ '--open-dur': `${openDuration}ms` } as React.CSSProperties) : undefined}
      aria-hidden
    >
      <div className={`${styles.half} ${styles.top}`}>
        <Ball kind={kind} mode="top" size="100%" extent={extent} viewBox={`${100 - ex} ${100 - ey} ${2 * ex} ${ey}`} buttonClassName={styles.btn} />
      </div>
      <div className={`${styles.half} ${styles.bottom}`}>
        <Ball kind={kind} mode="bottom" size="100%" extent={extent} viewBox={`${100 - ex} 100 ${2 * ex} ${ey}`} buttonClassName={styles.btn} />
      </div>
    </div>
  )
}
