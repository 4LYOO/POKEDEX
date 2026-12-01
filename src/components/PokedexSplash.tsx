import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { playBeep, playChime, playClick, playPowerOn, playWhoosh, unlockAudio } from '../audio/click'
import styles from './PokedexSplash.module.css'

type Phase = 'intro' | 'boot' | 'hold' | 'open' | 'done'

type Props = {
  /** Vrai quand les données de démarrage sont chargées */
  ready: boolean
  /** Nombre d'espèces enregistrées (écran de démarrage), une fois les données chargées */
  species?: number
  sound: boolean
  onDone: () => void
}

// Entrée 550 ms, démarrage 800 ms ; ouverture : capot (0-700 ms), allumage de l'écran (250-500 ms),
// écran de démarrage (500-1200 ms), plongée dans l'écran (1100-1850 ms) ; fondu 250 ms
const T_INTRO = 550
const T_BOOT = 800
const T_OPEN = 1850
const T_FADE = 250

/** Taille de l'appareil et zoom final calculés selon l'écran. */
function useGeometry() {
  return useMemo(() => {
    const vw = window.innerWidth
    const vh = window.innerHeight
    // Appareil de proportions 100 x 155 (unités « em » : 1 em = 1 % de la largeur)
    // Appareil plus grand : 92 % de la largeur (82 % de la hauteur au plus)
    const w = Math.min(vw * 0.92, (vh * 0.82) / 1.55, 600)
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
 * reflet), puis son capot s'ouvre (rebond, secousse, souffle) ; l'écran intérieur s'allume comme un
 * écran cathodique, affiche son démarrage (en-tête de l'appli, état du système, barre de chargement,
 * carillon) et la caméra plonge dans l'écran, qui devient l'appli. Passable d'un toucher.
 */
export function PokedexSplash({ ready, species, sound: soundProp, onDone }: Props) {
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
    if (sound) {
      playWhoosh()
      setTimeout(playPowerOn, 250)
      setTimeout(playChime, 1050)
    }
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
      <div className={styles.dust} />
      <div className={styles.halo} />
      <div className={styles.floor} />
      <div className={styles.camera}>
        <div className={styles.device}>
          {/* Corps : écran intérieur, visible une fois le capot ouvert */}
          <div className={styles.body}>
            <div className={styles.screen}>
              {/* Écran de démarrage : allumage cathodique, en-tête rouge comme l'appli, état du système */}
              <div className={styles.boot}>
                <div className={styles.bootHeader}>
                  <span className={styles.bootLens} />
                  <span className={styles.bootDots}>
                    <i />
                    <i />
                    <i />
                  </span>
                  <span className={styles.bootTitle}>Pokédex</span>
                </div>
                <div className={styles.bootLines}>
                  <span>Système national</span>
                  <span>{species ? `${species.toLocaleString('fr-FR')} espèces enregistrées` : 'Données en mémoire'}</span>
                  <span>Version {__APP_VERSION__}</span>
                </div>
                <svg className={styles.bootEmblem} viewBox="0 0 200 200">
                  <circle cx="100" cy="100" r="88" pathLength="100" />
                  <path d="M12 100 H72 M128 100 H188" pathLength="100" />
                  <circle cx="100" cy="100" r="28" pathLength="100" />
                </svg>
                <div className={styles.bootBar}>
                  <i />
                </div>
                <span className={styles.bootReady}>Prêt</span>
              </div>
              <div className={styles.crtLine} />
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
