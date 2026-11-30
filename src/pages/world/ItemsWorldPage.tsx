import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { normalize } from '../../lib/search'
import { itemsIndex, useWorld, useWorldGame } from '../../world/world'
import { BackTo } from '../../champions/ui'
import { BallLoader } from '../../components/BallLoader'
import { PageTitle } from '../../components/ui/PageTitle'
import { IconChevronRight } from '../../components/icons'
import { WorldGamePicker, WorldSource } from './WorldUi'
import styles from '../pages.module.css'
import w from './world.module.css'

/** Objets des jeux : tous les objets d'un jeu et où les trouver. */
export function ItemsWorldPage() {
  const [game, setGame] = useWorldGame()
  const world = useWorld(game)
  const navigate = useNavigate()
  const [q, setQ] = useState('')
  const [open, setOpen] = useState<string | null>(null)

  const index = useMemo(() => (world ? itemsIndex(world) : []), [world])
  const shown = useMemo(() => {
    const n = normalize(q)
    return n.length < 2 ? index : index.filter((e) => normalize(e.name).includes(n) || e.places.some((p) => normalize(p.place.name).includes(n)))
  }, [index, q])

  return (
    <>
      <BackTo to="/plus" />
      <PageTitle code="05.7">Objets des jeux</PageTitle>
      <p className={styles.subtitle}>Tous les objets à trouver dans un jeu, et où les obtenir.</p>
      <WorldGamePicker value={game} onChange={setGame} />
      <input className={w.search} placeholder="Rechercher un objet ou un lieu" value={q} onChange={(e) => setQ(e.target.value)} autoCorrect="off" spellCheck={false} />

      {world === null ? (
        <BallLoader label="Chargement…" />
      ) : world === undefined ? (
        <p className={w.muted}>Données indisponibles pour ce jeu.</p>
      ) : (
        <>
          <p className={w.muted}>
            {shown.length} objets · {world.places.filter((p) => p.items.length).length} lieux
          </p>
          <div className={`glass hud ${styles.group}`}>
            {shown.map((e) => (
              <div key={e.name} className={w.itemBlock}>
                <button className={w.itemRow} aria-expanded={open === e.name} onClick={() => setOpen(open === e.name ? null : e.name)}>
                  <span className={w.itemName}>{e.name}</span>
                  <span className={w.count}>
                    {e.places.length} lieu{e.places.length > 1 ? 'x' : ''}
                  </span>
                  <IconChevronRight style={{ transform: open === e.name ? 'rotate(90deg)' : undefined }} />
                </button>
                {open === e.name && (
                  <ul className={w.itemPlaces}>
                    {e.places.map(({ place, item }, i) => (
                      <li key={i}>
                        <button onClick={() => navigate(`/monde/carte?lieu=${place.id}`)}>
                          <strong>{place.name}</strong>
                          {item.q ? ` ×${item.q}` : ''}
                          {item.k && <small> · {item.k}</small>}
                          {item.how && <span>{item.how}</span>}
                        </button>
                      </li>
                    ))}
                    {e.id !== null && (
                      <li>
                        <button className={w.link} onClick={() => navigate(`/index/objets/${e.id}`)}>
                          Fiche de l’objet
                        </button>
                      </li>
                    )}
                  </ul>
                )}
              </div>
            ))}
          </div>
          <WorldSource />
        </>
      )}
    </>
  )
}
