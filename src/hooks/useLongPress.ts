import { useRef } from 'react'

/**
 * Appui long (500 ms) sans déplacement. Le clic qui suit un appui long est ignoré.
 * Retourne les gestionnaires à poser sur l'élément, et `wasLong()` à tester dans onClick.
 */
export function useLongPress(onLong: () => void, delay = 500) {
  const timer = useRef<number | undefined>(undefined)
  const start = useRef<{ x: number; y: number } | null>(null)
  const fired = useRef(false)
  const cancel = () => {
    window.clearTimeout(timer.current)
    start.current = null
  }
  return {
    handlers: {
      onPointerDown: (e: React.PointerEvent) => {
        fired.current = false
        start.current = { x: e.clientX, y: e.clientY }
        timer.current = window.setTimeout(() => {
          fired.current = true
          navigator.vibrate?.(10)
          onLong()
        }, delay)
      },
      onPointerMove: (e: React.PointerEvent) => {
        if (start.current && Math.hypot(e.clientX - start.current.x, e.clientY - start.current.y) > 10) cancel()
      },
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
      onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    },
    wasLong: () => {
      const v = fired.current
      fired.current = false
      return v
    },
  }
}
