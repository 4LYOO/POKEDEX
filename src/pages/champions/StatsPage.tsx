import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { db, type MatchRow } from '../../db/db'
import { useData } from '../../data/store'
import { normalize } from '../../lib/search'
import { uid } from '../../team/model'
import { useTeams } from '../../team/store'
import { useUndo } from '../../state/undo'
import { useMeta } from '../../champions/meta'
import { BackTo, FormatSwitch, pct, pokemonName, useChampionsFormat } from '../../champions/ui'
import { matchStats } from '../../champions/stats'
import { BallLoader } from '../../components/BallLoader'
import { PokemonImage } from '../../components/pokedex/PokemonImage'
import { PageTitle } from '../../components/ui/PageTitle'
import styles from '../pages.module.css'
import px from '../../components/pokedex/pokedex.module.css'
import ch from '../champions.module.css'

const KINDS: [MatchRow['kind'], string][] = [
  ['ranked', 'Classé'],
  ['tournament', 'Tournoi'],
  ['casual', 'Amical'],
]

/** Mes stats : journal des combats noté par le joueur, statistiques calculées sur l'appareil. */
export function StatsPage() {
  const { core } = useData()
  const meta = useMeta()
  const teams = useTeams()
  const navigate = useNavigate()
  const undo = useUndo()
  const [format, setFormat] = useChampionsFormat()
  const all = useLiveQuery(() => db.matches.orderBy('date').reverse().toArray(), [])
  const [adding, setAdding] = useState(false)

  const matches = useMemo(() => (all ?? []).filter((m) => m.format === format), [all, format])
  const stats = useMemo(() => matchStats(matches), [matches])

  if (!core || !all || !teams) return <BallLoader label="Chargement…" />
  const myTeams = teams.filter((t) => t.gameKey === 'champions' && (t.format ?? 'doubles') === format)
  const teamName = (id: string | null) => teams.find((t) => t.id === id)?.name ?? 'Équipe supprimée'

  const remove = async (m: MatchRow) => {
    await db.matches.delete(m.id)
    undo('Combat supprimé', () => db.matches.put(m))
  }

  return (
    <>
      <BackTo to="/champions" />
      <PageTitle code="04.4">Mes stats</PageTitle>
      <p className={styles.subtitle}>Notez vos combats : taux de victoire par équipe, par Pokémon amené et contre chaque adversaire. Tout reste sur l’appareil.</p>
      <FormatSwitch value={format} onChange={setFormat} />

      {adding ? (
        <MatchForm
          format={format}
          teams={myTeams}
          roster={meta?.formats.find((f) => f.key === format)?.pokemon.map((p) => p.id) ?? []}
          onDone={() => setAdding(false)}
        />
      ) : (
        <button className={styles.primary} style={{ width: '100%' }} onClick={() => setAdding(true)}>
          Noter un combat
        </button>
      )}

      {matches.length === 0 ? (
        <div className={`glass hud ${styles.empty}`} style={{ marginTop: 'var(--s-4)' }}>
          <h2>Aucun combat noté</h2>
          <p>Après chaque combat, notez le résultat, l’équipe, vos Pokémon amenés et ceux de l’adversaire.</p>
        </div>
      ) : (
        <>
          <section className={`glass hud ${ch.hero}`} style={{ marginTop: 'var(--s-4)' }}>
            <div className={ch.counters}>
              <span>
                <strong>{pct(stats.winRate)}</strong> victoires
              </span>
              <span>
                <strong>
                  {stats.wins}–{stats.losses}
                </strong>
                V – D
              </span>
              <span>
                <strong>{stats.streak.count}</strong>
                {`${stats.streak.result === 'win' ? 'victoire' : 'défaite'}${stats.streak.count > 1 ? 's' : ''} de suite`}
              </span>
            </div>
          </section>

          {stats.byTeam.length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>Par équipe</h2>
              <div className={`glass hud ${ch.block}`}>
                {stats.byTeam.map((r) => (
                  <WinRow key={r.key} label={teamName(r.key)} wins={r.wins} total={r.total} onClick={() => navigate(`/equipes/${r.key}`)} />
                ))}
              </div>
            </>
          )}
          {stats.byBrought.length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>Mes Pokémon amenés</h2>
              <div className={`glass hud ${ch.block}`}>
                {stats.byBrought.map((r) => (
                  <WinRow key={r.key} label={pokemonName(core, r.key)} img={r.key} wins={r.wins} total={r.total} />
                ))}
              </div>
            </>
          )}
          {stats.byOpponent.length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>Contre les adversaires (les plus affrontés)</h2>
              <div className={`glass hud ${ch.block}`}>
                {stats.byOpponent.slice(0, 15).map((r) => (
                  <WinRow key={r.key} label={pokemonName(core, r.key)} img={r.key} wins={r.wins} total={r.total} />
                ))}
              </div>
            </>
          )}

          <h2 className={styles.sectionTitle}>Historique</h2>
          <div className={`glass hud ${styles.group}`}>
            {matches.slice(0, 50).map((m) => (
              <div key={m.id} className={ch.matchRow}>
                <span className={ch.result} data-result={m.result}>
                  {m.result === 'win' ? 'V' : 'D'}
                </span>
                <span className={ch.tourMain}>
                  <span>
                    {new Date(m.date).toLocaleDateString('fr-FR')} · {KINDS.find((k) => k[0] === m.kind)?.[1]}
                    {m.teamId ? ` · ${teamName(m.teamId)}` : ''}
                  </span>
                  <span className={ch.miniTeam}>
                    {m.brought.map((p) => (
                      <span key={p} className={ch.miniImg}>
                        <PokemonImage id={p} kind="thumb" />
                      </span>
                    ))}
                    {m.opponents.length > 0 && <span className={ch.vs}>contre</span>}
                    {m.opponents.map((p) => (
                      <span key={p} className={ch.miniImg}>
                        <PokemonImage id={p} kind="thumb" />
                      </span>
                    ))}
                  </span>
                  {m.note && <span className={ch.desc}>{m.note}</span>}
                </span>
                <button className={ch.smallBtn} onClick={() => remove(m)} aria-label="Supprimer ce combat">
                  ×
                </button>
              </div>
            ))}
          </div>
        </>
      )}
    </>
  )
}

function WinRow({ label, wins, total, img, onClick }: { label: string; wins: number; total: number; img?: number; onClick?: () => void }) {
  const content = (
    <>
      <span className={`${ch.shareLabel} ${ch.withImg}`}>
        {img !== undefined && (
          <span className={ch.miniImg}>
            <PokemonImage id={img} kind="thumb" />
          </span>
        )}
        {label}
      </span>
      <span className={ch.shareBar} aria-hidden>
        <span style={{ width: `${(wins / total) * 100}%` }} />
      </span>
      <span className={ch.sharePct}>
        {pct(wins / total)}
        <small> {wins}/{total}</small>
      </span>
    </>
  )
  return onClick ? (
    <button className={ch.shareRow} onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className={ch.shareRow}>{content}</div>
  )
}

function MatchForm({ format, teams, roster, onDone }: { format: MatchRow['format']; teams: { id: string; name: string; members: { pokemonId: number; mega: number | null }[] }[]; roster: number[]; onDone: () => void }) {
  const { core } = useData()
  const [result, setResult] = useState<MatchRow['result']>('win')
  const [kind, setKind] = useState<MatchRow['kind']>('ranked')
  const [teamId, setTeamId] = useState<string>(teams[0]?.id ?? '')
  const [brought, setBrought] = useState<number[]>([])
  const [opponents, setOpponents] = useState<number[]>([])
  const [q, setQ] = useState('')
  const [note, setNote] = useState('')
  const team = teams.find((t) => t.id === teamId)
  const max = format === 'doubles' ? 4 : 3
  const results = useMemo(() => {
    const n = normalize(q)
    if (!core || n.length < 2) return []
    return roster.filter((id) => normalize(pokemonName(core, id)).includes(n) && !opponents.includes(id)).slice(0, 6)
  }, [q, roster, opponents, core])
  if (!core) return null

  const save = async () => {
    await db.matches.add({ id: uid(), date: Date.now(), format, result, kind, teamId: teamId || null, brought, opponents, note: note.trim() })
    onDone()
  }
  const toggle = (id: number) => setBrought((b) => (b.includes(id) ? b.filter((x) => x !== id) : b.length < max ? [...b, id] : b))

  return (
    <section className={`glass hud ${ch.form}`}>
      <div className={px.segment} role="radiogroup" aria-label="Résultat">
        <button role="radio" aria-checked={result === 'win'} onClick={() => setResult('win')}>
          Victoire
        </button>
        <button role="radio" aria-checked={result === 'loss'} onClick={() => setResult('loss')}>
          Défaite
        </button>
      </div>
      <div className={px.segment} role="radiogroup" aria-label="Type de combat">
        {KINDS.map(([k, label]) => (
          <button key={k} role="radio" aria-checked={kind === k} onClick={() => setKind(k)}>
            {label}
          </button>
        ))}
      </div>
      <label className={ch.field}>
        <span className="readout">Équipe</span>
        <select value={teamId} onChange={(e) => (setTeamId(e.target.value), setBrought([]))}>
          <option value="">Aucune</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      {team && team.members.length > 0 && (
        <div className={ch.field}>
          <span className="readout">
            Pokémon amenés ({brought.length}/{max})
          </span>
          <div className={ch.pickRow}>
            {team.members.map((m) => {
              const id = m.mega ?? m.pokemonId
              return (
                <button key={id} className={ch.pick} aria-pressed={brought.includes(id)} onClick={() => toggle(id)} aria-label={pokemonName(core, id)}>
                  <PokemonImage id={id} kind="thumb" />
                </button>
              )
            })}
          </div>
        </div>
      )}
      <div className={ch.field}>
        <span className="readout">Équipe adverse ({opponents.length}/6)</span>
        <div className={ch.pickRow}>
          {opponents.map((id) => (
            <button key={id} className={ch.pick} aria-pressed onClick={() => setOpponents((o) => o.filter((x) => x !== id))} aria-label={`Retirer ${pokemonName(core, id)}`}>
              <PokemonImage id={id} kind="thumb" />
            </button>
          ))}
        </div>
        {opponents.length < 6 && <input className={ch.search} placeholder="Ajouter un Pokémon adverse" value={q} onChange={(e) => setQ(e.target.value)} autoCorrect="off" spellCheck={false} />}
        {results.length > 0 && (
          <div className={ch.chips}>
            {results.map((id) => (
              <button
                key={id}
                className={ch.chip}
                onClick={() => {
                  setOpponents((o) => [...o, id])
                  setQ('')
                }}
              >
                {pokemonName(core, id)}
              </button>
            ))}
          </div>
        )}
      </div>
      <label className={ch.field}>
        <span className="readout">Note</span>
        <input className={ch.search} value={note} maxLength={140} placeholder="Facultatif : ce qui a marché, l’erreur à éviter…" onChange={(e) => setNote(e.target.value)} />
      </label>
      <div className={ch.actions}>
        <button className={styles.primary} onClick={save}>
          Enregistrer
        </button>
        <button className={`glass ${ch.secondary}`} onClick={onDone}>
          Annuler
        </button>
      </div>
    </section>
  )
}
