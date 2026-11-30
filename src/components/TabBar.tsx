import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { IconMore, IconPokedex, IconTeams, IconTracker, IconTypes } from './icons'
import { useBallTransition } from './BallTransition'
import styles from './layout.module.css'

export const TABS = [
  { path: '/pokedex', label: 'Pokédex', Icon: IconPokedex },
  { path: '/equipes', label: 'Équipes', Icon: IconTeams },
  { path: '/suivi', label: 'Suivi', Icon: IconTracker },
  { path: '/types', label: 'Types', Icon: IconTypes },
  { path: '/plus', label: 'Plus', Icon: IconMore },
]

const PAD = 4
const DRAG_THRESHOLD = 6

/**
 * Barre d'onglets en verre. Une lentille de verre marque l'onglet actif ;
 * on peut la faire glisser du doigt le long de la barre pour changer d'onglet.
 */
export function TabBar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const ballTransition = useBallTransition()
  const barRef = useRef<HTMLElement>(null)
  const drag = useRef<{ startX: number; pointerId: number; active: boolean } | null>(null)
  const [dragX, setDragX] = useState<number | null>(null)
  const [barWidth, setBarWidth] = useState(0)

  useEffect(() => {
    const el = barRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setBarWidth(el.getBoundingClientRect().width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Les sous-pages de « Plus » (comparateur, index, favoris) gardent l'onglet Plus actif
  const MORE_PAGES = ['/comparer', '/index', '/favoris']
  const activeIndex = MORE_PAGES.some((x) => pathname.startsWith(x)) ? TABS.length - 1 : Math.max(0, TABS.findIndex((t) => pathname.startsWith(t.path)))
  const slot = barWidth ? (barWidth - PAD * 2) / TABS.length : 0
  const lensX = dragX ?? PAD + activeIndex * slot
  const hoverIndex = dragX === null ? activeIndex : Math.round((dragX - PAD) / slot)

  const go = (index: number) => {
    const { path } = TABS[index]
    if (index === activeIndex) {
      if (pathname !== path) navigate(path)
      else window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    ballTransition(() => navigate(path))
  }

  const xFromEvent = (e: PointerEvent) => {
    const rect = barRef.current!.getBoundingClientRect()
    return Math.min(Math.max(e.clientX - rect.left - slot / 2, PAD), rect.width - PAD - slot)
  }

  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    drag.current = { startX: e.clientX, pointerId: e.pointerId, active: false }
  }
  const onPointerMove = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    if (!d || d.pointerId !== e.pointerId) return
    if (!d.active && Math.abs(e.clientX - d.startX) > DRAG_THRESHOLD) {
      d.active = true
      barRef.current!.setPointerCapture(e.pointerId)
    }
    if (d.active) setDragX(xFromEvent(e))
  }
  const onPointerEnd = (e: PointerEvent<HTMLElement>) => {
    const d = drag.current
    drag.current = null
    if (!d?.active) return
    const index = Math.min(TABS.length - 1, Math.max(0, Math.round((xFromEvent(e) - PAD) / slot)))
    setDragX(null)
    if (e.type === 'pointerup') go(index)
  }

  return (
    <nav
      ref={barRef}
      className={styles.tabbar}
      aria-label="Navigation principale"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
    >
      {slot > 0 && (
        <span
          className={styles.lensTab}
          data-dragging={dragX !== null || undefined}
          style={{ width: slot, transform: `translateX(${lensX}px)${dragX !== null ? ' scale(1.12)' : ''}` }}
          aria-hidden
        />
      )}
      {TABS.map(({ path, label, Icon }, i) => {
        const active = i === activeIndex
        return (
          <button
            key={path}
            className={styles.tab}
            data-active={i === hoverIndex || undefined}
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              // Un glissement se termine par un clic sur la barre, pas sur un bouton
              if (dragX === null) go(i)
            }}
          >
            <Icon size={24} />
            <span>{label}</span>
          </button>
        )
      })}
    </nav>
  )
}
