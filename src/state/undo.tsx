import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import styles from '../components/layout.module.css'

type Undo = { message: string; undo: () => unknown; id: number }
const UndoContext = createContext<(message: string, undo: () => unknown) => void>(() => {})

const DURATION = 6000

/** Bandeau « Annuler » après chaque suppression (cahier des charges, section 6). */
export function UndoProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Undo | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const push = useCallback((message: string, undo: () => unknown) => {
    window.clearTimeout(timer.current)
    const id = Date.now()
    setCurrent({ message, undo, id })
    timer.current = window.setTimeout(() => setCurrent((c) => (c?.id === id ? null : c)), DURATION)
  }, [])
  useEffect(() => () => window.clearTimeout(timer.current), [])

  return (
    <UndoContext.Provider value={push}>
      {children}
      {current && (
        <div className={`glass hud ${styles.toast}`} role="status" key={current.id}>
          <span className={styles.toastText}>{current.message}</span>
          <button
            className={styles.toastAction}
            onClick={() => {
              void current.undo()
              setCurrent(null)
            }}
          >
            Annuler
          </button>
        </div>
      )}
    </UndoContext.Provider>
  )
}

export const useUndo = () => useContext(UndoContext)
