import { useEffect, useState } from 'react'
import { useSettings } from '../state/settings'
import { gamesByGeneration, genLabel, getGame, SPINOFF_GAMES, type Game } from '../data/games'
import { IconCheck, IconChevronDown } from './icons'
import { Toggle } from './ui/Toggle'
import styles from './GameSelector.module.css'

export function GameSelector({ onClose }: { onClose: () => void }) {
  const { settings, update } = useSettings()
  const [othersOpen, setOthersOpen] = useState(() => !!getGame(settings.gameId)?.spinOff)
  const [closing, setClosing] = useState(false)
  const selected = getGame(settings.gameId)

  const close = () => setClosing(true)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [])

  const choose = (id: string) => {
    update('gameId', id)
    close()
  }

  const row = (game: Game) => {
    const active = settings.gameId === game.id
    return (
      <button key={game.id} className={styles.row} data-active={active || undefined} onClick={() => choose(game.id)}>
        <span className={styles.rowMain}>
          <span>{game.name}</span>
          <span className={styles.rowMeta}>
            {game.region}
            {game.dlc ? ` · DLC : ${game.dlc.join(', ')}` : ''}
          </span>
        </span>
        {active && <IconCheck className={styles.check} />}
      </button>
    )
  }

  return (
    <div
      className={styles.backdrop}
      data-closing={closing || undefined}
      onClick={close}
      onAnimationEnd={(e) => closing && e.target === e.currentTarget && onClose()}
    >
      <div
        className={`glass ${styles.sheet}`}
        role="dialog"
        aria-modal="true"
        aria-label="Choisir un jeu"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={styles.grabber} aria-hidden />
        <div className={styles.head}>
          <h2>Jeu</h2>
          <button className={styles.done} onClick={close}>
            OK
          </button>
        </div>

        {selected?.dlc && (
          <div className={`glass ${styles.group}`}>
            <Toggle
              label="Inclure les DLC"
              description={selected.dlc.join(', ')}
              checked={settings.includeDlc}
              onChange={(v) => update('includeDlc', v)}
            />
          </div>
        )}

        <div className={styles.scroll}>
          <div className={`glass ${styles.group}`}>
            <button
              className={styles.row}
              data-active={settings.gameId === 'all' || undefined}
              onClick={() => choose('all')}
            >
              <span className={styles.rowMain}>
                <span>Tous les jeux</span>
                <span className={styles.rowMeta}>Aucune restriction</span>
              </span>
              {settings.gameId === 'all' && <IconCheck className={styles.check} />}
            </button>
          </div>

          {gamesByGeneration().map(([gen, games]) => (
            <section key={gen}>
              <h3 className={styles.genTitle}>{genLabel(gen)}</h3>
              <div className={`glass ${styles.group}`}>
                {games.map(row)}
              </div>
            </section>
          ))}

          {settings.showSpinOffs && (
            <section>
              <button
                className={styles.othersToggle}
                aria-expanded={othersOpen}
                onClick={() => setOthersOpen((v) => !v)}
              >
                <span>Autres jeux</span>
                <IconChevronDown style={{ transform: othersOpen ? 'rotate(180deg)' : undefined }} />
              </button>
              {othersOpen && (
                <div className={`glass ${styles.group}`}>
                  {SPINOFF_GAMES.map(row)}
                </div>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  )
}
