import { useState } from 'react'
import { useSettings } from '../state/settings'
import { dlcOf, findGame } from '../data/games'
import { useData } from '../data/store'
import { IconChevronDown } from './icons'
import { GameSelector } from './GameSelector'
import styles from './layout.module.css'

export function Header() {
  const { settings } = useSettings()
  const [open, setOpen] = useState(false)
  const { core } = useData()
  const game = findGame(core, settings.gameId)
  const hasDlc = !!(core && game && dlcOf(core, game.key).length)

  return (
    <>
      <header className={styles.header}>
        <div className={styles.brand}>
          {/* Rappel du Pokédex : grand objectif bleu et trois voyants */}
          <span className={styles.lens} aria-hidden />
          <span className={styles.lights} aria-hidden>
            <i />
            <i />
            <i />
          </span>
          <span className={styles.brandName}>Pokédex</span>
        </div>
        <button className={styles.gameButton} onClick={() => setOpen(true)} aria-haspopup="dialog">
          <span className={styles.gameLabel}>
            {game ? (game.versions.find((v) => v.key === settings.version)?.n.fr ?? game.n.fr) : "Tous les jeux"}
            {hasDlc && settings.includeDlc && <span className={styles.dlcBadge}>DLC</span>}
          </span>
          <IconChevronDown />
        </button>
        {/* Découpe en escalier, liseré lumineux */}
        <svg className={styles.step} viewBox="0 0 100 14" preserveAspectRatio="none" aria-hidden>
          <path d="M0 13 H40 L44 1 H100" />
        </svg>
      </header>
      {open && <GameSelector onClose={() => setOpen(false)} />}
    </>
  )
}
