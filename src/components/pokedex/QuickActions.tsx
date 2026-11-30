import { useNavigate } from 'react-router-dom'
import type { CaptureStatus } from '../../db/db'
import type { Entry } from '../../data/filter'
import { CAPTURE_LABELS, setCapture, toggleFavorite } from '../../state/personal'
import { COMPARE_MAX, useCompare } from '../../state/compare'
import { Sheet, sheetStyles as s } from '../ui/Sheet'
import { CaptureBadge } from './CaptureBadge'
import { IconChevronRight } from '../icons'
import px from './pokedex.module.css'

/** Actions rapides (appui long sur un Pokémon de la liste). */
export function QuickActions({
  entry,
  gameKey,
  gameName,
  status,
  favorite,
  onClose,
}: {
  entry: Entry
  gameKey: string | null
  gameName: string | null
  status: CaptureStatus | undefined
  favorite: boolean
  onClose: () => void
}) {
  const navigate = useNavigate()
  const compare = useCompare()
  const inCompare = compare.ids.includes(entry.p.id)
  return (
    <Sheet title={entry.name.fr} onClose={onClose}>
      {gameKey && (
        <>
          <h3 className={s.title}>Suivi · {gameName}</h3>
          <div className={px.statusRow} role="radiogroup" aria-label="Statut de capture">
            {([undefined, 'seen', 'caught', 'shiny'] as (CaptureStatus | undefined)[]).map((st) => (
              <button key={st ?? 'none'} role="radio" aria-checked={status === st} onClick={() => setCapture(gameKey, entry.s.id, st ?? null)}>
                <CaptureBadge status={st} size={22} />
                <span>{st ? CAPTURE_LABELS[st] : 'Aucun'}</span>
              </button>
            ))}
          </div>
        </>
      )}
      <div className={s.group} style={{ marginTop: 'var(--s-3)' }}>
        <button className={s.row} onClick={() => navigate(`/pokemon/${entry.p.id}`)}>
          <span>Ouvrir la fiche</span>
          <IconChevronRight />
        </button>
        <button className={s.row} onClick={() => toggleFavorite('pokemon', entry.p.id)}>
          <span>{favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}</span>
        </button>
        <button className={s.row} onClick={() => compare.toggle(entry.p.id)}>
          <span>{inCompare ? 'Retirer du comparateur' : `Ajouter au comparateur (${compare.ids.length}/${COMPARE_MAX})`}</span>
        </button>
      </div>
      {!gameKey && <p className={px.note}>Choisissez un jeu en haut de l’écran pour noter vos captures.</p>}
    </Sheet>
  )
}
