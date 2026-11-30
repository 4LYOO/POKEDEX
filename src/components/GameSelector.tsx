import { useState } from 'react'
import { useSettings } from '../state/settings'
import { useData } from '../data/store'
import { dlcOf, findGame, genLabel, mainGamesByGen, otherGames } from '../data/games'
import type { GameData } from '../data/schema'
import { IconCheck, IconChevronDown } from './icons'
import { Toggle } from './ui/Toggle'
import { Sheet, sheetStyles as s } from './ui/Sheet'

const regionLabel = (core: ReturnType<typeof useData>['core'], keys?: string[]) => {
  const labels = (core?.labels.regions ?? {}) as Record<string, { fr: string }>
  return (keys ?? []).map((k) => labels[k]?.fr ?? k).join(', ')
}

/** Sélecteur de jeu global : série principale par génération, DLC, puis « Autres jeux » replié. */
export function GameSelector({ onClose }: { onClose: () => void }) {
  const { settings, update } = useSettings()
  const { core } = useData()
  const selected = findGame(core, settings.gameId)
  const [othersOpen, setOthersOpen] = useState(() => !!((selected?.spinOff && selected.key !== 'champions') || selected?.japanOnly))
  const [closeKey, setCloseKey] = useState(0)

  if (!core) return null

  const choose = (key: string) => {
    if (key !== settings.gameId) update('version', '')
    update('gameId', key)
    setCloseKey((k) => k + 1)
  }

  const row = (g: GameData) => {
    const active = settings.gameId === g.key
    const dlc = dlcOf(core, g.key)
    return (
      <button key={g.key} className={s.row} data-active={active || undefined} onClick={() => choose(g.key)}>
        <span className={s.rowMain}>
          <span>{g.n.fr}</span>
          <span className={s.rowMeta}>
            {regionLabel(core, g.regions)}
            {dlc.length ? ` · DLC : ${dlc.map((d) => d.n.fr).join(', ')}` : ''}
          </span>
        </span>
        {active && <IconCheck className={s.check} />}
      </button>
    )
  }

  const dlc = selected ? dlcOf(core, selected.key) : []
  const champions = core.games.find((g) => g.key === 'champions')

  return (
    <Sheet
      closeSignal={closeKey}
      title="Jeu"
      onClose={onClose}
      header={
        selected && (selected.versions.length > 1 || dlc.length > 0) ? (
          <div className={s.group}>
            {selected.versions.length > 1 && (
              <div className={`${s.row} ${s.versionRow}`}>
                <span className={s.rowMain}>
                  <span>Version</span>
                  <span className={s.rowMeta}>Sprites et descriptions de cette version</span>
                </span>
                <span className={s.versionSwitch} role="radiogroup" aria-label="Version">
                  {selected.versions.map((v, i) => {
                    const active = settings.version ? settings.version === v.key : i === 0
                    return (
                      <button key={v.key} role="radio" aria-checked={active} onClick={() => update('version', v.key)}>
                        {v.n.fr}
                      </button>
                    )
                  })}
                </span>
              </div>
            )}
            {dlc.length > 0 && (
              <Toggle
                label="Inclure les DLC"
                description={dlc.map((d) => d.n.fr).join(', ')}
                checked={settings.includeDlc}
                onChange={(v) => update('includeDlc', v)}
              />
            )}
          </div>
        ) : null
      }
    >
      <div className={s.group}>
        <button className={s.row} data-active={settings.gameId === 'all' || undefined} onClick={() => choose('all')}>
          <span className={s.rowMain}>
            <span>Tous les jeux</span>
            <span className={s.rowMeta}>Aucune restriction</span>
          </span>
          {settings.gameId === 'all' && <IconCheck className={s.check} />}
        </button>
      </div>

      {/* Pokémon Champions : à part et en tête, toujours accessible */}
      {champions && (
        <section>
          <h3 className={s.title}>Compétition</h3>
          <div className={s.group}>
            <button className={s.row} data-active={settings.gameId === champions.key || undefined} onClick={() => choose(champions.key)}>
              <span className={s.rowMain}>
                <span>Pokémon Champions</span>
                <span className={s.rowMeta}>Pokédex du jeu de combat compétitif</span>
              </span>
              {settings.gameId === champions.key && <IconCheck className={s.check} />}
            </button>
          </div>
        </section>
      )}

      {mainGamesByGen(core).map(([gen, games]) => (
        <section key={gen}>
          <h3 className={s.title}>{genLabel(gen)}</h3>
          <div className={s.group}>{games.map(row)}</div>
        </section>
      ))}

      {settings.showSpinOffs && (
        <section>
          <button className={s.othersToggle} aria-expanded={othersOpen} onClick={() => setOthersOpen((v) => !v)}>
            <span>Autres jeux</span>
            <IconChevronDown style={{ transform: othersOpen ? 'rotate(180deg)' : undefined }} />
          </button>
          {othersOpen && <div className={s.group}>{otherGames(core).filter((g) => g.key !== 'champions').map(row)}</div>}
        </section>
      )}
    </Sheet>
  )
}
