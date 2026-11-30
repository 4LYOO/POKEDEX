import { useNavigate } from 'react-router-dom'
import { IconChevronRight } from '../components/icons'
import { PageTitle } from '../components/ui/PageTitle'
import styles from './pages.module.css'

type Item = { label: string; to?: string; step?: number }

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Types et monde',
    items: [
      { label: 'Types et table des types', to: '/types' },
      { label: 'Objets des jeux et où les trouver', to: '/monde/objets' },
      { label: 'Dresseurs importants et leurs équipes', to: '/monde/dresseurs' },
      { label: 'Carte interactive', to: '/monde/carte' },
    ],
  },
  {
    title: 'Index',
    items: [
      { label: 'Attaques', to: '/index/attaques' },
      { label: 'Talents', to: '/index/talents' },
      { label: 'Objets', to: '/index/objets' },
    ],
  },
  {
    title: 'Outils',
    items: [
      { label: 'Comparateur', to: '/comparer' },
      { label: 'Favoris', to: '/favoris' },
    ],
  },
  { title: 'Application', items: [{ label: 'Réglages', to: '/plus/reglages' }] },
]

export function MorePage() {
  const navigate = useNavigate()
  return (
    <>
      <PageTitle code="05">Plus</PageTitle>
      {GROUPS.map((g) => (
        <section key={g.title}>
          <h2 className={styles.sectionTitle}>{g.title}</h2>
          <div className={`glass hud ${styles.group}`}>
            {g.items.map((item) => (
              <button
                key={item.label}
                className={styles.menuRow}
                disabled={!item.to}
                onClick={() => item.to && navigate(item.to)}
              >
                <span>{item.label}</span>
                <span className={styles.menuMeta}>
                  {item.step && `Étape ${item.step}`}
                  {item.to && <IconChevronRight />}
                </span>
              </button>
            ))}
          </div>
        </section>
      ))}
    </>
  )
}
