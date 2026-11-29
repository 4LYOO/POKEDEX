import { useNavigate } from 'react-router-dom'
import { IconChevronRight } from '../components/icons'
import { PageTitle } from '../components/ui/PageTitle'
import styles from './pages.module.css'

type Item = { label: string; to?: string; step?: number }

const GROUPS: { title: string; items: Item[] }[] = [
  {
    title: 'Index',
    items: [
      { label: 'Attaques', step: 8 },
      { label: 'Talents', step: 8 },
      { label: 'Objets', step: 8 },
    ],
  },
  { title: 'Outils', items: [{ label: 'Comparateur', step: 8 }] },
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
