import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { MoveData } from '../../data/fiche'
import type { Core } from '../../data/schema'
import { TYPE_ABBR, TYPE_NAMES, typeKey } from '../../data/types'
import { battleForm, defenseTable, offensiveCoverage, suggestions, teamBalance, type CoverageLine } from '../../team/analysis'
import { typesInGen } from '../../data/logic'
import { teamContext, useTeamAllowed } from '../../team/context'
import type { Team } from '../../team/model'
import { applyFilters, DEFAULT_FILTERS, DEFAULT_SORT } from '../../data/filter'
import { useEntries } from '../../data/hooks'
import { PokemonImage } from '../pokedex/PokemonImage'
import { TypeChip } from '../ui/TypeChip'
import styles from './analysis.module.css'

const STAT_SHORT = ['PV', 'Atq', 'Déf', 'SpA', 'SpD', 'Vit']
type Tab = 'defense' | 'coverage' | 'balance' | 'suggestions'

/** Analyse de l'équipe (étape 7). */
export function TeamAnalysis({ core, team, moves }: { core: Core; team: Team; moves: MoveData[] | null | undefined }) {
  const [tab, setTab] = useState<Tab>('defense')
  const { ctx, rules } = teamContext(core, team)
  const moveMap = useMemo(() => new Map((moves ?? []).map((m) => [m.id, m])), [moves])
  const members = team.members
  const nameOf = (uid: string) => {
    const m = members.find((x) => x.uid === uid)
    if (!m) return '?'
    const p = battleForm(core, m)
    const s = core.species.find((x) => x.id === p.sp)!
    return m.nickname || (p.def ? s.n.fr : (p.n?.fr ?? s.n.fr))
  }
  const typeName = (t: number) => TYPE_NAMES[typeKey(t)]?.fr ?? '?'

  const defense = useMemo(() => defenseTable(core, members, rules), [core, members, rules])
  const coverage = useMemo(() => offensiveCoverage(core, members, moveMap, rules, ctx.game ? ctx.maxOrder : Infinity), [core, members, moveMap, rules, ctx])
  const balance = useMemo(() => teamBalance(core, members, moveMap, rules), [core, members, moveMap, rules])

  if (!members.length) return <p className={styles.empty}>Ajoutez des Pokémon pour analyser l’équipe.</p>

  const shared = defense.filter((d) => d.shared)
  const uncovered = coverage.filter((c) => c.best <= 1)
  const hasMoves = members.some((m) => m.moves.some((x) => x !== null))

  return (
    <section className={`glass hud ${styles.panel}`}>
      <div className={styles.tabs} role="tablist" data-noswipe>
        {(
          [
            ['defense', 'Défense'],
            ['coverage', 'Couverture'],
            ['balance', 'Équilibre'],
            ['suggestions', 'Suggestions'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)}>
            {label}
            {k === 'defense' && shared.length > 0 && <span className={styles.badge}>{shared.length}</span>}
            {k === 'coverage' && hasMoves && uncovered.length > 0 && <span className={styles.badge}>{uncovered.length}</span>}
          </button>
        ))}
      </div>

      {tab === 'defense' && (
        <>
          {shared.length > 0 ? (
            <p className={styles.alert}>
              Faiblesses partagées : <strong>{shared.map((d) => typeName(d.attack)).join(', ')}</strong>
            </p>
          ) : (
            <p className={styles.ok}>Aucune faiblesse partagée par plusieurs membres.</p>
          )}
          <div className={styles.tableScroll} data-noswipe>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Attaque</th>
                  {members.map((m) => (
                    <th key={m.uid} title={nameOf(m.uid)}>
                      <span className={`display ${styles.head}`}>
                        <PokemonImage id={m.mega ?? m.pokemonId} kind="thumb" />
                      </span>
                    </th>
                  ))}
                  <th>Faibles</th>
                  <th>Résist.</th>
                </tr>
              </thead>
              <tbody>
                {defense.map((d) => (
                  <tr key={d.attack} data-shared={d.shared || undefined}>
                    <th>
                      <span className={styles.typeTag} style={{ ['--t' as string]: `var(--type-${typeKey(d.attack)})` }}>
                        {TYPE_ABBR[typeKey(d.attack)]}
                      </span>
                    </th>
                    {d.detail.map((x) => (
                      <td key={x.uid} className={styles.cell} data-m={x.value} data-ability={x.byAbility || undefined}>
                        {label(x.value)}
                      </td>
                    ))}
                    <td className={styles.count} data-bad={d.weak >= 2 || undefined}>
                      {d.weak || ''}
                    </td>
                    <td className={styles.count} data-good={d.resist + d.immune > 0 || undefined}>
                      {d.resist + d.immune || ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className={styles.note}>
            Types du jeu{rules.tera ? ' (hors Téracristal)' : ''}
            {rules.abilities ? ' ; cases soulignées : effet du talent (Lévitation, Absorb Eau, Isograisse…)' : ''}.
          </p>
        </>
      )}

      {tab === 'coverage' &&
        (!hasMoves ? (
          <p className={styles.empty}>Choisissez des attaques pour calculer la couverture offensive.</p>
        ) : (
          <>
            {uncovered.length ? (
              <div className={styles.block}>
                <span className="readout">Non couverts ({uncovered.length})</span>
                <div className={styles.chips}>
                  {uncovered.map((c) => (
                    <TypeChip key={c.defense} type={typeKey(c.defense)} size="sm" />
                  ))}
                </div>
                <p className={styles.note}>Aucune attaque offensive de l’équipe ne les touche en super efficace.</p>
              </div>
            ) : (
              <p className={styles.ok}>Tous les types sont touchés en super efficace par au moins une attaque.</p>
            )}
            <div className={styles.coverList}>
              {coverage
                .filter((c) => c.best > 1)
                .map((c) => (
                  <div key={c.defense} className={styles.coverRow}>
                    <TypeChip type={typeKey(c.defense)} size="sm" />
                    <span className={styles.coverBy}>
                      {[...new Set(c.hitters.map(([uid, mid]) => `${moveMap.get(mid)?.n.fr ?? '?'} (${nameOf(uid)})`))].join(' · ')}
                    </span>
                  </div>
                ))}
            </div>
          </>
        ))}

      {tab === 'balance' && (
        <>
          <div className={styles.block}>
            <span className="readout">Répartition des attaques</span>
            <Split c={balance.categories} />
          </div>
          <div className={styles.block}>
            <span className="readout">Stats de base moyennes</span>
            <div className={styles.avg}>
              {balance.average.map((v, i) => (
                <div key={i} className={styles.avgCell}>
                  <span className={styles.avgLabel}>{STAT_SHORT[i]}</span>
                  <span className={styles.avgValue}>{v}</span>
                </div>
              ))}
            </div>
          </div>
          <div className={styles.block}>
            <span className="readout">Classement par vitesse</span>
            <ol className={styles.speed}>
              {balance.speed.map((s) => (
                <li key={s.uid}>
                  <span>{nameOf(s.uid)}</span>
                  <span className={styles.mono}>
                    {s.value}
                    {!s.final && ' (base)'}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </>
      )}

      {tab === 'suggestions' && <Suggestions core={core} team={team} coverage={hasMoves ? coverage : []} defenseShared={shared.length} uncovered={hasMoves ? uncovered.length : 0} />}
    </section>
  )
}

const label = (v: number) => (v === 0 ? '0' : v === 4 ? '4' : v === 2 ? '2' : v === 0.5 ? '½' : v === 0.25 ? '¼' : '')

function Split({ c }: { c: { physical: number; special: number; status: number; unknown: number } }) {
  const total = c.physical + c.special + c.status || 1
  const parts = [
    ['Physique', c.physical, 'phys'],
    ['Spéciale', c.special, 'spec'],
    ['Statut', c.status, 'stat'],
  ] as const
  return (
    <>
      <div className={styles.split}>
        {parts.map(([l, n, k]) => (n ? <span key={k} data-k={k} style={{ flex: n }} title={`${l} : ${n}`} /> : null))}
      </div>
      <div className={styles.splitLegend}>
        {parts.map(([l, n, k]) => (
          <span key={k} data-k={k}>
            <i /> {l} {n} ({Math.round((n / total) * 100)} %)
          </span>
        ))}
      </div>
    </>
  )
}

/** Suggestions transparentes, dans le jeu de l'équipe et selon ses contraintes. */
function Suggestions({
  core,
  team,
  coverage,
  defenseShared,
  uncovered,
}: {
  core: Core
  team: Team
  coverage: CoverageLine[]
  defenseShared: number
  uncovered: number
}) {
  const navigate = useNavigate()
  const entries = useEntries()
  const allowed = useTeamAllowed(core, team, -1)
  const { ctx, rules } = teamContext(core, team)
  const list = useMemo(() => {
    if (!allowed) return null
    const rows = applyFilters({ entries, filters: { ...DEFAULT_FILTERS }, sort: DEFAULT_SORT, ctx, moveLearners: null, allowed })
    const def = defenseTable(core, team.members, rules)
    return suggestions(core, rows.map((r) => r.e.p), def, coverage, rules, (t) => TYPE_NAMES[typeKey(t)]?.fr ?? '?')
  }, [allowed, entries, ctx, core, team.members, rules, coverage])

  if (team.members.length >= 6) return <p className={styles.empty}>L’équipe est complète. Retirez un membre pour voir des suggestions.</p>
  if (!defenseShared && !uncovered) return <p className={styles.ok}>Pas de faiblesse partagée à compenser.</p>
  if (!list) return <p className={styles.empty}>Calcul…</p>
  if (!list.length) return <p className={styles.empty}>Aucun Pokémon disponible ne compense ces faiblesses avec les contraintes actuelles.</p>

  return (
    <>
      <p className={styles.note}>Pokémon disponibles dans le jeu de l’équipe et respectant ses contraintes, classés selon leurs types.</p>
      <div className={styles.suggestions}>
        {list.map((sg) => {
          const p = core.pokemon.find((x) => x.id === sg.pokemonId)!
          const s = core.species.find((x) => x.id === p.sp)!
          return (
            <button key={sg.pokemonId} className={styles.sugg} onClick={() => navigate(`/pokemon/${p.id}`)}>
              <span className={`display ${styles.suggImg}`}>
                <PokemonImage id={p.id} kind="thumb" />
              </span>
              <span className={styles.suggMain}>
                <span className={styles.suggName}>{p.def ? s.n.fr : (p.n?.fr ?? s.n.fr)}</span>
                <span className={styles.chips}>
                  {typesInGen(p, rules.gen).map((t) => (
                    <TypeChip key={t} type={typeKey(t)} size="sm" />
                  ))}
                </span>
                {sg.reasons.map((r) => (
                  <span key={r} className={styles.reason}>
                    {r}
                  </span>
                ))}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}
