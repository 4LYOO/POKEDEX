import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { BallCurtain, type CurtainPhase } from './balls/BallCurtain'
import { pickBall } from './balls/pick'
import type { BallKind } from './balls/Ball'
import { playClick } from '../audio/click'
import { useSettings } from '../state/settings'
import { useReducedMotion } from '../hooks/useReducedMotion'

type Ctx = {
  /** Lance la transition Ball (fermeture puis ouverture) autour d'un changement d'écran. */
  ballTransition: (change: () => void) => void
}

const TransitionContext = createContext<Ctx | null>(null)

// Fermeture 240 + pause 120 + ouverture 260 = 620 ms
const T_CLOSE = 240
const T_HOLD = 120
const T_OPEN = 260

export function BallTransitionProvider({ children }: { children: ReactNode }) {
  const { settings } = useSettings()
  const reduced = useReducedMotion()
  const [state, setState] = useState<{ kind: BallKind; phase: CurtainPhase } | null>(null)
  const busy = useRef(false)

  const ballTransition = useCallback(
    (change: () => void) => {
      if (!settings.ballAnimations || reduced) {
        change()
        return
      }
      if (busy.current) return
      busy.current = true
      const kind = pickBall()
      setState({ kind, phase: 'closing' })
      setTimeout(() => {
        change()
        window.scrollTo(0, 0)
        setState({ kind, phase: 'closed' })
        if (settings.clickSound) playClick()
      }, T_CLOSE)
      setTimeout(() => setState({ kind, phase: 'opening' }), T_CLOSE + T_HOLD)
      setTimeout(() => {
        setState(null)
        busy.current = false
      }, T_CLOSE + T_HOLD + T_OPEN + 30)
    },
    [settings.ballAnimations, settings.clickSound, reduced],
  )

  return (
    <TransitionContext.Provider value={{ ballTransition }}>
      {children}
      {state && <BallCurtain kind={state.kind} phase={state.phase} size={104} openDuration={T_OPEN} />}
    </TransitionContext.Provider>
  )
}

export function useBallTransition() {
  const ctx = useContext(TransitionContext)
  if (!ctx) throw new Error('useBallTransition doit être utilisé dans BallTransitionProvider')
  return ctx.ballTransition
}
