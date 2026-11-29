import { useEffect, useRef, useState } from 'react'
import { playClick, unlockAudio } from '../audio/click'
import styles from './PokedexSplash.module.css'

type Phase = 'boot' | 'hold' | 'open'

type Props = {
  /** Vrai quand les données de démarrage sont chargées */
  ready: boolean
  sound: boolean
  onDone: () => void
}

// Démarrage (objectif, voyants, clic) ≈ 1 s, puis ouverture du capot ≈ 0,7 s
const T_BOOT = 1000

/**
 * Lancement à froid : le Pokédex fermé occupe tout l'écran, s'allume, puis son capot
 * s'ouvre comme un livre pour révéler l'appli. Passable d'un toucher.
 */
export function PokedexSplash({ ready, sound: soundProp, onDone }: Props) {
  const [phase, setPhase] = useState<Phase>('boot')
  const [bootDone, setBootDone] = useState(false)
  const [sound] = useState(soundProp)
  const opened = useRef(false)

  useEffect(() => {
    const t1 = setTimeout(() => sound && playClick(), T_BOOT - 120)
    const t2 = setTimeout(() => setBootDone(true), T_BOOT)
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [sound])

  useEffect(() => {
    if (bootDone && !opened.current) {
      if (ready) {
        opened.current = true
        setPhase('open')
      } else setPhase('hold')
    }
  }, [bootDone, ready])

  const skip = () => {
    unlockAudio()
    if (opened.current) return
    opened.current = true
    if (sound) playClick()
    setPhase('open')
  }

  return (
    <div className={styles.stage} data-phase={phase} onClick={skip} aria-hidden>
      <div
        className={styles.cover}
        onAnimationEnd={(e) => {
          if (e.target === e.currentTarget && phase === 'open') onDone()
        }}
      >
        {/* Partie haute en relief, découpe en escalier caractéristique */}
        <svg className={styles.relief} viewBox="0 0 100 100" preserveAspectRatio="none">
          <defs>
            <linearGradient id="pdx-raised" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#ff4b5f" />
              <stop offset="1" stopColor="#d10a2a" />
            </linearGradient>
          </defs>
          <path d="M0 0 H100 V19 H60 L50 29 H0 Z" fill="url(#pdx-raised)" />
          <path d="M0 29 H50 L60 19 H100" fill="none" stroke="#5c0412" strokeWidth="4" vectorEffect="non-scaling-stroke" />
          <path d="M0 29.6 H50.3 L60.3 19.6 H100" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>

        <div className={styles.hinge}>
          <span />
          <span />
          <span />
        </div>

        {/* Grand objectif bleu */}
        <div className={styles.lens}>
          <div className={styles.lensGlass} />
        </div>

        {/* Trois voyants : rouge, jaune, vert */}
        <div className={styles.lights}>
          <span className={styles.red} />
          <span className={styles.yellow} />
          <span className={styles.green} />
        </div>

        {/* Emblème en creux */}
        <svg className={styles.emblem} viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="90" fill="none" stroke="currentColor" strokeWidth="8" />
          <path d="M10 100 H70 M130 100 H190" stroke="currentColor" strokeWidth="8" />
          <circle cx="100" cy="100" r="28" fill="none" stroke="currentColor" strokeWidth="8" />
        </svg>

        <div className={styles.shadow} />
      </div>
    </div>
  )
}
