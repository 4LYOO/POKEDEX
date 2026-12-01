import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDataFile, useMovesIndex } from '../../data/hooks'
import { roleLabel, useTrainers, useWorldGame, type Trainer } from '../../world/world'
import { gameRoster } from '../../world/roster'
import { BackTo } from '../../champions/ui'
import { BallLoader } from '../../components/BallLoader'
import { PokemonImage } from '../../components/pokedex/PokemonImage'
import { PageTitle } from '../../components/ui/PageTitle'
import { WorldGamePicker, WorldSource } from './WorldUi'
import styles from '../pages.module.css'
import px from '../../components/pokedex/pokedex.module.css'
import w from './world.module.css'

type Named = { id: number; n: { fr: string } }
const ROLES: Trainer['role'][] = ['gym', 'elite', 'champion', 'rival']
/** Libellés courts des filtres (« Champions » se confondait avec l'onglet Champions) */
const SHORT: Record<Trainer['role'], string> = { gym: 'Arènes', elite: 'Conseil 4', champion: 'Maîtres', rival: 'Rivaux' }

/** Dresseurs importants d'un jeu (Champions d'Arène, Conseil 4, Maîtres, rivaux) et leurs équipes. */
export function TrainersPage() {
  const [game, setGame] = useWorldGame()
  const data = useTrainers()
  const items = useDataFile<Named[]>('items.json')
  const abilities = useDataFile<Named[]>('abilities.json')
  const moves = useMovesIndex(true)
  const navigate = useNavigate()
  const [role, setRole] = useState<Trainer['role'] | 'all'>('all')

  const list = useMemo(() => {
    const trainers = data?.trainers ?? []
    // Liste de référence du jeu (ordre des badges, du Conseil 4…) ; sinon classement d'après les équipes
    const rows =
      gameRoster(data?.roster, trainers, game)?.map((r) => ({ ...trainers.find((t) => t.id === r.id)!, key: r.key, name: r.name, note: r.note, role: r.role, teams: r.teams })) ??
      trainers.flatMap((t) => {
        const teams = t.teams.filter((team) => team.g.includes(game))
        const roles = [...new Set(teams.map((team) => team.role ?? t.role))]
        return roles.map((r) => ({ ...t, key: `${t.id}-${r}`, note: undefined as string | undefined, role: r, teams: teams.filter((team) => (team.role ?? t.role) === r) }))
      }).filter((t) => t.teams.length)
    return rows.filter((t) => role === 'all' || t.role === role)
  }, [data, game, role])
  const label = (list: Named[] | null | undefined, v: number | string | undefined) =>
    v === undefined ? null : typeof v === 'string' ? v : (list?.find((x) => x.id === v)?.n.fr ?? '…')

  return (
    <>
      <BackTo to="/plus" />
      <PageTitle code="05.8">Dresseurs</PageTitle>
      <p className={styles.subtitle}>Champions d’Arène (Capitaines et Doyens à Alola), Conseil 4, Maîtres et rivaux, dans l’ordre du jeu, avec leurs équipes.</p>
      <WorldGamePicker value={game} onChange={setGame} />
      <div className={px.segment} role="radiogroup" aria-label="Catégorie" data-noswipe>
        <button role="radio" aria-checked={role === 'all'} onClick={() => setRole('all')}>
          Tous
        </button>
        {ROLES.map((r) => (
          <button key={r} role="radio" aria-checked={role === r} onClick={() => setRole(r)}>
            {SHORT[r] === 'Arènes' && (game === 'sun-moon' || game === 'ultra-sun-ultra-moon') ? 'Îles' : SHORT[r]}
          </button>
        ))}
      </div>

      {data === null ? (
        <BallLoader label="Chargement…" />
      ) : list.length === 0 ? (
        <p className={w.muted}>Aucun dresseur répertorié pour ce jeu dans cette catégorie.</p>
      ) : (
        ROLES.filter((r) => list.some((t) => t.role === r)).map((r) => (
          <section key={r}>
            <h2 className={styles.sectionTitle}>{roleLabel(r, game)}</h2>
            {list
              .filter((t) => t.role === r)
              .map((t) => (
                <div key={t.key} className={`glass hud ${w.trainer}`}>
                  <div className={w.trainerHead}>
                    {t.teams.find((x) => x.img) && (
                      <span className={w.trainerImg}>
                        <img src={`${import.meta.env.BASE_URL}img/trainers/${t.teams.find((x) => x.img)!.img}`} alt="" loading="lazy" />
                      </span>
                    )}
                    <div>
                      <h3 className={w.trainerName}>{t.name}</h3>
                      {t.note && <span className={w.trainerNote}>{t.note}</span>}
                    </div>
                  </div>
                  {t.teams.length === 0 && <p className={w.muted}>Pas d’équipe à affronter dans ce rôle.</p>}
                  {t.teams.map((team, i) => (
                    <div key={i} className={w.team}>
                      {(team.label || t.teams.length > 1) && <span className="readout">{team.label ?? `Équipe ${i + 1}`}</span>}
                      <div className={w.party}>
                        {team.party.map((m, k) => (
                          <button key={k} className={w.member} onClick={() => m.p && navigate(`/pokemon/${m.p}`)} disabled={!m.p}>
                            <span className={w.memberImg}>{m.p ? <PokemonImage id={m.p} kind="thumb" /> : null}</span>
                            <span className={w.memberText}>
                              <strong>
                                {m.n}
                                {m.lv ? <small> N. {m.lv}</small> : null}
                              </strong>
                              {(m.item !== undefined || m.ab !== undefined) && (
                                <small>{[label(items, m.item), label(abilities, m.ab)].filter(Boolean).join(' · ')}</small>
                              )}
                              {m.mv.length > 0 && <small className={w.moves}>{m.mv.map((x) => (typeof x === 'string' ? x : (moves?.find((y) => y.id === x)?.n.fr ?? '…'))).join(', ')}</small>}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              ))}
          </section>
        ))
      )}
      <WorldSource />
    </>
  )
}
