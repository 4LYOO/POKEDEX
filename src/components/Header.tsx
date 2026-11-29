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
      <header className={`glass ${styles.header}`}>
        <div className={styles.brand}>
          <span className={styles.led} aria-hidden />
          <span>Pokédex</span>
        </div>
        <button className={`glass ${styles.gameButton}`} onClick={() => setOpen(true)} aria-haspopup="dialog">
          <span className={styles.gameLabel}>
            {game ? game.name : 'Tous les jeux'}
            {game?.dlc && settings.includeDlc && <span className={styles.dlcBadge}>DLC</span>}
          </span>
          <IconChevronDown />
        </button>
      </header>
      {open && <GameSelector onClose={() => setOpen(false)} />}
    </>
  )
}
