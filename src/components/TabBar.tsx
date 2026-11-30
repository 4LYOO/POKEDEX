import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { IconMore, IconPokedex, IconTeams, IconTracker, IconTrophy } from './icons'
import { useBallTransition } from './BallTransition'
import { useTeam } from '../team/store'
import styles from './layout.module.css'

export const TABS = [
  { path: '/pokedex', label: 'Pokédex', Icon: IconPokedex },
  { path: '/equipes', label: 'Équipes', Icon: IconTeams },
  { path: '/suivi', label: 'Suivi', Icon: IconTracker },
  { path: '/champions', label: 'Champions', Icon: IconTrophy },
  { path: '/plus', label: 'Plus', Icon: IconMore },
]

const PAD = 4
const DRAG_THRESHOLD = 6
const COLLAPSE_AFTER = 120 // px défilés avant de pouvoir réduire la barre
const SCROLL_DELTA = 24 // px de défilement continu pour réduire / rouvrir

/** Réduit la barre en bulle quand on descend, la rouvre quand on remonte ou en haut de page. */
function useCollapsedOnScroll(pathname: string) {
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => setCollapsed(false), [pathname])
  useEffect(() => {
    let last = window.scrollY
    let anchor = last
    let dir = 0
    const onScroll = () => {
      const y = window.scrollY
      const d = Math.sign(y - last)
      if (d !== 0 && d !== dir) {
        dir = d
        anchor = last
      }
      last = y
      if (y < COLLAPSE_AFTER) setCollapsed(false)
      else if (dir > 0 && y - anchor > SCROLL_DELTA) setCollapsed(true)
      else if (dir < 0 && anchor - y > SCROLL_DELTA) setCollapsed(false)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  return [collapsed, setCollapsed] as const
}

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
  const [collapsed, setCollapsed] = useCollapsedOnScroll(pathname)

  useEffect(() => {
    const el = barRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setBarWidth(el.getBoundingClientRect().width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Les sous-pages de « Plus » (types, comparateur, index, favoris) gardent l'onglet Plus actif
  const MORE_PAGES = ['/types', '/monde', '/comparer', '/index', '/favoris']
  // Une équipe Champions s'édite sous /equipes mais appartient à l'onglet Champions
  const teamId = pathname.match(/^\/equipes\/([^/]+)/)?.[1]
  const team = useTeam(teamId)
  const championsTab = TABS.findIndex((t) => t.path === '/champions')
  const activeIndex = MORE_PAGES.some((x) => pathname.startsWith(x))
    ? TABS.length - 1
    : team?.gameKey === 'champions'
      ? championsTab
      : Math.max(0, TABS.findIndex((t) => pathname.startsWith(t.path)))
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
    if (collapsed) return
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
    <>
    <button
      className={styles.bubble}
      data-visible={collapsed || undefined}
      onClick={() => setCollapsed(false)}
      aria-label="Afficher les onglets"
      tabIndex={collapsed ? 0 : -1}
      aria-hidden={!collapsed}
    >
      <IconPokedex size={23} />
    </button>
    <nav
      ref={barRef}
      className={styles.tabbar}
      aria-label="Navigation principale"
      data-collapsed={collapsed || undefined}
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
            tabIndex={collapsed ? -1 : undefined}
            aria-hidden={collapsed || undefined}
            onClick={() => {
              // Un glissement se termine par un clic sur la barre, pas sur un bouton
              if (dragX === null) go(i)
            }}
          >
            <Icon size={21} />
            <span>{label}</span>
          </button>
        )
      })}
    </nav>
    </>
  )
}
