import { useState } from 'react'
import { useSettings } from '../state/settings'
import { getGame } from '../data/games'
import { IconChevronDown } from './icons'
import { GameSelector } from './GameSelector'
import styles from './layout.module.css'

export function Header() {
  const { settings } = useSettings()
  const [open, setOpen] = useState(false)
  const game = getGame(settings.gameId)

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
            {game ? game.name : 'Tous les jeux'}
            {game?.dlc && settings.includeDlc && <span className={styles.dlcBadge}>DLC</span>}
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
