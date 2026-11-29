import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { playBeep, playClick, unlockAudio } from '../audio/click'
import styles from './PokedexSplash.module.css'

type Phase = 'intro' | 'boot' | 'hold' | 'open' | 'done'

type Props = {
  /** Vrai quand les données de démarrage sont chargées */
  ready: boolean
  sound: boolean
  onDone: () => void
}

// Entrée 450 ms, démarrage 800 ms, ouverture + plongée dans l'écran 850 ms, fondu 250 ms
const T_INTRO = 450
const T_BOOT = 800
const T_OPEN = 850
const T_FADE = 250

/** Taille de l'appareil et zoom final calculés selon l'écran. */
function useGeometry() {
  return useMemo(() => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    // Appareil de proportions 100 x 155 (unités « em » : 1 em = 1 % de la largeur)
    const w = Math.min(vw * 0.66, (vh * 0.56) / 1.55, 340)
    const em = w / 100
    // Écran intérieur : 76 x 100 em, centré en (52, 60) ; centre de l'appareil en (50, 77.5)
    const zoom = Math.max(vw / (76 * em), vh / (100 * em)) * 1.32
    return {
      '--w': `${w}px`,
      '--zoom': zoom,
      '--tx': `${-2 * em * zoom}px`,
      '--ty': `${17.5 * em * zoom}px`,
    } as CSSProperties
  }, [])
}

/**
 * Lancement à froid : un Pokédex en 3D entre dans le champ, s'allume (objectif, voyants,
 * reflet), puis son capot s'ouvre et la caméra plonge dans l'écran, qui devient l'appli.
 * Passable d'un toucher.
 */
export function PokedexSplash({ ready, sound: soundProp, onDone }: Props) {
  const [phase, setPhase] = useState<Phase>('intro')
  const [bootDone, setBootDone] = useState(false)
  const [sound] = useState(soundProp)
  const opened = useRef(false)
  const geometry = useGeometry()

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase((p) => (p === 'intro' ? 'boot' : p)), T_INTRO),
      // Bips des trois voyants, puis le clic d'ouverture
      ...[0, 1, 2].map((i) => setTimeout(() => sound && playBeep(880 + i * 220), T_INTRO + 120 + i * 170)),
      setTimeout(() => sound && playClick(), T_INTRO + T_BOOT - 60),
      setTimeout(() => setBootDone(true), T_INTRO + T_BOOT),
    ]
    return () => timers.forEach(clearTimeout)
  }, [sound])

  const open = () => {
    if (opened.current) return
    opened.current = true
    setPhase('open')
    setTimeout(() => setPhase('done'), T_OPEN)
    setTimeout(onDone, T_OPEN + T_FADE)
  }

  useEffect(() => {
    if (!bootDone) return
    if (ready) open()
    else setPhase('hold')
  }, [bootDone, ready])

  const skip = () => {
    unlockAudio()
    if (opened.current) return
    if (sound) playClick()
    open()
  }

  return (
    <div className={styles.stage} data-phase={phase} style={geometry} onClick={skip} aria-hidden>
      <div className={styles.floor} />
      <div className={styles.camera}>
        <div className={styles.device}>
          {/* Corps : écran intérieur, visible une fois le capot ouvert */}
          <div className={styles.body}>
            <div className={styles.screen}>
              <div className={styles.scan} />
            </div>
            <div className={styles.bodyControls}>
              <span className={styles.bodyButton} />
              <span className={styles.bodyBar} />
              <span className={styles.bodyBar} />
            </div>
          </div>
          {/* Tranches : épaisseur de l'appareil */}
          <div className={styles.edgeRight} />
          <div className={styles.edgeBottom} />
          <div className={styles.edgeTop} />

          {/* Capot, charnière à gauche */}
          <div className={styles.cover}>
            <div className={styles.front}>
              <svg className={styles.relief} viewBox="0 0 100 155" preserveAspectRatio="none">
                <defs>
                  <linearGradient id="pdx-raised" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#ff5a6c" />
                    <stop offset="1" stopColor="#d80c2c" />
                  </linearGradient>
                </defs>
                <path d="M0 0 H100 V30 H62 L52 44 H0 Z" fill="url(#pdx-raised)" />
                <path d="M0 44 H52 L62 30 H100" fill="none" stroke="#4a020e" strokeWidth="1.4" />
                <path d="M0 44.9 H52.4 L62.4 30.9 H100" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.5" />
              </svg>
              <div className={styles.hinge}>
                <span />
                <span />
                <span />
              </div>
              <div className={styles.lens}>
                <div className={styles.lensGlass}>
                  <div className={styles.lensRing} />
                </div>
              </div>
              <div className={styles.lights}>
                <span className={styles.red} />
                <span className={styles.yellow} />
                <span className={styles.green} />
              </div>
              <svg className={styles.emblem} viewBox="0 0 200 200">
                <circle cx="100" cy="100" r="90" fill="none" stroke="currentColor" strokeWidth="9" />
                <path d="M10 100 H70 M130 100 H190" stroke="currentColor" strokeWidth="9" />
                <circle cx="100" cy="100" r="28" fill="none" stroke="currentColor" strokeWidth="9" />
              </svg>
              <div className={styles.sheen} />
            </div>
            {/* Face intérieure du capot */}
            <div className={styles.back}>
              <div className={styles.keypad}>
                {Array.from({ length: 10 }, (_, i) => (
                  <span key={i} />
                ))}
              </div>
              <span className={styles.backBar} />
              <span className={styles.backBar} />
            </div>
          </div>
        </div>
      </div>
      <div className={styles.flash} />
    </div>
  )
}
