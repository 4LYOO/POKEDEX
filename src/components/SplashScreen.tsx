import { useEffect, useRef, useState } from 'react'
import { BallCurtain, type CurtainPhase } from './balls/BallCurtain'
import { pickBall } from './balls/pick'
import { playClick, unlockAudio } from '../audio/click'

type Props = {
  /** Vrai quand les données de démarrage sont chargées. */
  ready: boolean
  sound: boolean
  onDone: () => void
}

// Durées (ms) : apparition 200, 3 tremblements 750, clic 200, ouverture 420 → ~1,5 s
const T_APPEAR = 200
const T_SHAKE = 750
const T_CLICK = 200

/** Animation d'ouverture, au lancement à froid uniquement. Passable d'un toucher. */
export function SplashScreen({ ready, sound: soundProp, onDone }: Props) {
  const [kind] = useState(pickBall)
  const [sound] = useState(soundProp)
  const [phase, setPhase] = useState<CurtainPhase>('appear')
  const [timelineDone, setTimelineDone] = useState(false)
  const skipped = useRef(false)

  useEffect(() => {
    const timers = [
      setTimeout(() => setPhase('shake'), T_APPEAR),
      setTimeout(() => {
        setPhase('click')
        if (sound) playClick()
      }, T_APPEAR + T_SHAKE),
      setTimeout(() => setTimelineDone(true), T_APPEAR + T_SHAKE + T_CLICK),
    ]
    return () => timers.forEach(clearTimeout)
  }, [sound])

  // On n'ouvre que lorsque la séquence est finie ET les données prêtes
  useEffect(() => {
    if (timelineDone && !skipped.current) setPhase(ready ? 'open' : 'hold')
  }, [timelineDone, ready])

  const skip = () => {
    unlockAudio()
    if (skipped.current) return
    skipped.current = true
    if (sound) playClick()
    setPhase('open')
  }

  return (
    <BallCurtain
      kind={kind}
      phase={phase}
      size={150}
      onClick={skip}
      onAnimationEnd={() => {
        if (phase === 'open') onDone()
      }}
    />
  )
}
