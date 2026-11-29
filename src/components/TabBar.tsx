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

export function TabBar() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const ballTransition = useBallTransition()
  const current = TABS.find((t) => pathname.startsWith(t.path))?.path

  return (
    <nav className={`glass ${styles.tabbar}`} aria-label="Navigation principale">
      {TABS.map(({ path, label, Icon }) => {
        const active = current === path
        return (
          <button
            key={path}
            className={styles.tab}
            data-active={active || undefined}
            aria-current={active ? 'page' : undefined}
            onClick={() => {
              if (active) {
                // Retour à la racine de l'onglet
                if (pathname !== path) navigate(path)
                else window.scrollTo({ top: 0, behavior: 'smooth' })
                return
              }
              ballTransition(() => navigate(path))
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
