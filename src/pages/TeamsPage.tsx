import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { findGame } from '../data/games'
import { useData } from '../data/store'
import { useSettings } from '../state/settings'
import { useUndo } from '../state/undo'
import { createTeam, deleteTeam, duplicateTeam, swapOrder, updateTeam, useTeams } from '../team/store'
import { exportTeamsFile, importTeamsFile } from '../team/backup'
import type { Team } from '../team/model'
import { Ball } from '../components/balls/Ball'
import { BallLoader } from '../components/BallLoader'
import { useBallTransition } from '../components/BallTransition'
import { PokemonImage } from '../components/pokedex/PokemonImage'
import { PageTitle } from '../components/ui/PageTitle'
import { Sheet, sheetStyles as s } from '../components/ui/Sheet'
import { IconChevronRight, IconMore } from '../components/icons'
import styles from './pages.module.css'
import tm from '../components/team/team.module.css'

export function TeamsPage() {
  const teams = useTeams()
  const { core } = useData()
  const { settings } = useSettings()
  const navigate = useNavigate()
  const ballTransition = useBallTransition()
  const [tag, setTag] = useState<string | null>(null)
  const [menu, setMenu] = useState<Team | null>(null)
  const [backupMsg, setBackupMsg] = useState<string | null>(null)

  const tags = useMemo(() => [...new Set((teams ?? []).flatMap((t) => t.tags))].sort((a, b) => a.localeCompare(b, 'fr')), [teams])
  const visible = (teams ?? []).filter((t) => !tag || t.tags.includes(tag))

  // Regroupement par jeu, dans l'ordre des jeux (« Tous les jeux » en premier)
  const groups = useMemo(() => {
    const map = new Map<string, Team[]>()
    for (const t of visible) map.set(t.gameKey, [...(map.get(t.gameKey) ?? []), t])
    const order = (k: string) => (k === 'all' ? -1 : (findGame(core, k)?.order ?? 999))
    return [...map.entries()].sort((a, b) => order(a[0]) - order(b[0]))
  }, [visible, core])

  const open = (id: string) => ballTransition(() => navigate(`/equipes/${id}`))
  const create = async () => {
    const team = await createTeam(settings.gameId)
    open(team.id)
  }

  if (!teams) return <BallLoader label="Chargement des équipes…" />

  return (
    <>
      <PageTitle code="02">Équipes</PageTitle>

      <div className={tm.toolbar}>
        <button className={styles.primary} onClick={create}>
          Nouvelle équipe
        </button>
        <span className={tm.toolbarHint}>
          Jeu : {settings.gameId === 'all' ? 'Tous les jeux' : (findGame(core, settings.gameId)?.n.fr ?? settings.gameId)}
        </span>
      </div>

      {tags.length > 0 && (
        <div className={styles.chips}>
          <button className={`glass ${styles.chip}`} data-active={!tag || undefined} onClick={() => setTag(null)}>
            Toutes
          </button>
          {tags.map((t) => (
            <button key={t} className={`glass ${styles.chip}`} data-active={tag === t || undefined} onClick={() => setTag(tag === t ? null : t)}>
              {t}
            </button>
          ))}
        </div>
      )}

      {teams.length === 0 ? (
        <div className={`glass hud ${styles.empty}`}>
          <Ball kind="great" size={64} />
          <h2>Aucune équipe</h2>
          <p>Créez une équipe pour le jeu sélectionné en haut de l’écran, ou pour tous les jeux.</p>
        </div>
      ) : (
        groups.map(([gameKey, list]) => (
          <section key={gameKey}>
            <h2 className={styles.sectionTitle}>{gameKey === 'all' ? 'Tous les jeux' : (findGame(core, gameKey)?.n.fr ?? gameKey)}</h2>
            <div className={tm.teamList}>
              {list.map((t) => (
                <div key={t.id} className={`glass hud ${tm.teamCard}`}>
                  <button className={tm.teamMain} onClick={() => open(t.id)}>
                    <span className={tm.teamHead}>
                      <span className={tm.teamName}>{t.name}</span>
                      <span className="readout">{t.members.length} / 6</span>
                    </span>
                    <span className={tm.teamSprites}>
                      {Array.from({ length: 6 }, (_, i) => {
                        const m = t.members[i]
                        return (
                          <span key={i} className={`display ${tm.miniSlot}`}>
                            {m && <PokemonImage id={m.pokemonId} kind="thumb" />}
                          </span>
                        )
                      })}
                    </span>
                    {t.tags.length > 0 && (
                      <span className={tm.tags}>
                        {t.tags.map((x) => (
                          <span key={x} className={tm.tag}>
                            {x}
                          </span>
                        ))}
                      </span>
                    )}
                  </button>
                  <button className={tm.menuButton} onClick={() => setMenu(t)} aria-label={`Actions pour ${t.name}`}>
                    <IconMore />
                  </button>
                </div>
              ))}
            </div>
          </section>
        ))
      )}

      <h2 className={styles.sectionTitle}>Sauvegarde</h2>
      <div className={`glass hud ${styles.group}`}>
        <button
          className={styles.menuRow}
          disabled={!teams.length}
          onClick={async () => {
            const { count } = await exportTeamsFile()
            setBackupMsg(`${count} équipe${count > 1 ? 's' : ''} enregistrée${count > 1 ? 's' : ''} dans un fichier.`)
          }}
        >
          <span>Exporter toutes les équipes (JSON)</span>
        </button>
        <label className={styles.menuRow} style={{ cursor: 'pointer' }}>
          <span>Importer un fichier d’équipes</span>
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              try {
                const { added } = await importTeamsFile(file)
                setBackupMsg(`${added} équipe${added > 1 ? 's' : ''} ajoutée${added > 1 ? 's' : ''}.`)
              } catch (err) {
                setBackupMsg((err as Error).message)
              }
            }}
          />
        </label>
      </div>
      <p className={tm.hint}>{backupMsg ?? 'Le fichier reste sur votre appareil. L’import ajoute les équipes sans remplacer les vôtres.'}</p>

      {menu && <TeamMenu team={menu} teams={teams} onClose={() => setMenu(null)} onOpen={() => open(menu.id)} />}
    </>
  )
}

/** Actions d'une équipe : ouvrir, renommer, dupliquer, réordonner (si `reorder`), supprimer (avec annulation). */
export function TeamMenu({ team, teams, onClose, onOpen, reorder = true }: { team: Team; teams: Team[]; onClose: () => void; onOpen: () => void; reorder?: boolean }) {
  const undo = useUndo()
  const [name, setName] = useState(team.name)
  const [close, setClose] = useState(0)
  const index = teams.findIndex((t) => t.id === team.id)
  const done = () => setClose((n) => n + 1)

  return (
    <Sheet title={team.name} onClose={onClose} closeSignal={close}>
      <h3 className={s.title}>Nom</h3>
      <form
        className={tm.renameRow}
        onSubmit={(e) => {
          e.preventDefault()
          if (name.trim()) void updateTeam(team.id, { name: name.trim() })
          done()
        }}
      >
        <input className={s.input} value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Nom de l’équipe" />
        <button className={s.secondary} type="submit">
          Renommer
        </button>
      </form>

      <div className={s.group} style={{ marginTop: 'var(--s-4)' }}>
        <button
          className={s.row}
          onClick={() => {
            done()
            onOpen()
          }}
        >
          <span>Ouvrir</span>
          <IconChevronRight />
        </button>
        <button
          className={s.row}
          onClick={async () => {
            await duplicateTeam(team)
            done()
          }}
        >
          <span>Dupliquer</span>
        </button>
        {reorder && (
          <>
            <button className={s.row} disabled={index <= 0} onClick={async () => index > 0 && (await swapOrder(team, teams[index - 1]))}>
              <span>Monter</span>
            </button>
            <button
              className={s.row}
              disabled={index >= teams.length - 1}
              onClick={async () => index < teams.length - 1 && (await swapOrder(team, teams[index + 1]))}
            >
              <span>Descendre</span>
            </button>
          </>
        )}
        <button
          className={`${s.row} ${tm.danger}`}
          onClick={async () => {
            const restore = await deleteTeam(team)
            undo(`« ${team.name} » supprimée`, restore)
            done()
          }}
        >
          <span>Supprimer</span>
        </button>
      </div>
    </Sheet>
  )
}
