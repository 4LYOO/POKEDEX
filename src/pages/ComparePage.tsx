import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { abilitiesInGen, defenseGroups } from '../data/fiche'
import { useEntries, useGameContext } from '../data/hooks'
import { STAT_LABELS } from '../data/labels'
import { statsInGen, typesInGen } from '../data/logic'
import { useData } from '../data/store'
import { typeKey } from '../data/types'
import { normalize, textMatches } from '../lib/search'
import { COMPARE_MAX, useCompare } from '../state/compare'
import { BallLoader } from '../components/BallLoader'
import { PokemonImage } from '../components/pokedex/PokemonImage'
import { PageTitle } from '../components/ui/PageTitle'
import { TypeChip } from '../components/ui/TypeChip'
import styles from './pages.module.css'
import cp from './compare.module.css'

const COLORS = ['#ff4a62', '#5aa0ff', '#ffcf4a']

/** Comparateur : 2 ou 3 Pokémon côte à côte, selon le jeu sélectionné. */
export function ComparePage() {
  const { core } = useData()
  const ctx = useGameContext()
  const entries = useEntries()
  const navigate = useNavigate()
  const { ids, remove, toggle, clear } = useCompare()
  const [q, setQ] = useState('')

  const results = useMemo(() => {
    const n = normalize(q)
    if (n.length < 2) return []
    return entries.filter((e) => textMatches(e.search, n, false) || String(e.s.id) === n).slice(0, 6)
  }, [q, entries])

  if (!core || !ctx) return <BallLoader label="Chargement…" />
  const list = ids.map((id) => core.pokemon.find((p) => p.id === id)!).filter(Boolean)
  const info = list.map((p) => {
    const s = core.species.find((x) => x.id === p.sp)!
    const types = typesInGen(p, ctx.gen)
    return {
      p,
      s,
      name: p.def ? s.n.fr : (p.n?.fr ?? s.n.fr),
      types,
      stats: statsInGen(p, ctx.gen),
      abilities: ctx.gen >= 3 ? abilitiesInGen(p, ctx.gen) : [],
      def: defenseGroups(core, types, ctx.gen),
    }
  })
  const max = Math.max(150, ...info.flatMap((x) => x.stats))
  const cols = { gridTemplateColumns: `repeat(${Math.max(info.length, 1)}, minmax(0, 1fr))` }

  return (
    <>
      <PageTitle code="05.2">Comparateur</PageTitle>
      <p className={styles.subtitle}>
        Jusqu'à {COMPARE_MAX} Pokémon{ctx.game ? `, données de ${ctx.game.n.fr}` : ''}. Ajoutez-en depuis une fiche, par appui long dans la liste, ou ici.
      </p>

      {ids.length < COMPARE_MAX && (
        <div className={cp.add}>
          <input className={cp.search} placeholder="Ajouter un Pokémon (nom ou numéro)" value={q} onChange={(e) => setQ(e.target.value)} autoCorrect="off" spellCheck={false} />
          {results.length > 0 && (
            <div className={`glass ${cp.results}`}>
              {results.map((e) => (
                <button
                  key={e.p.id}
                  onClick={() => {
                    toggle(e.p.id)
                    setQ('')
                  }}
                  disabled={ids.includes(e.p.id)}
                >
                  <PokemonImage id={e.p.id} kind="thumb" />
                  <span>{e.name.fr}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {info.length === 0 ? (
        <div className={`glass hud ${styles.empty}`}>
          <h2>Aucun Pokémon à comparer</h2>
          <p>Ajoutez 2 ou 3 Pokémon pour les comparer côte à côte.</p>
        </div>
      ) : (
        <>
          <div className={cp.heads} style={cols}>
            {info.map((x, i) => (
              <div key={x.p.id} className={`glass hud ${cp.head}`} style={{ ['--c' as string]: COLORS[i] }}>
                <button className={cp.remove} onClick={() => remove(x.p.id)} aria-label={`Retirer ${x.name}`}>
                  ×
                </button>
                <button className={cp.headMain} onClick={() => navigate(`/pokemon/${x.p.id}`)}>
                  <span className={`display ${cp.img}`}>
                    <PokemonImage id={x.p.id} kind="art" />
                  </span>
                  <span className={cp.name}>{x.name}</span>
                </button>
                <span className={cp.types}>
                  {x.types.map((t) => (
                    <TypeChip key={t} type={typeKey(t)} size="sm" />
                  ))}
                </span>
              </div>
            ))}
          </div>

          <h2 className={styles.sectionTitle}>Statistiques</h2>
          <div className={`glass hud ${cp.block}`}>
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <div key={i} className={cp.statRow}>
                <span className={cp.statLabel}>{STAT_LABELS[i]}</span>
                <div className={cp.bars}>
                  {info.map((x, k) => {
                    const best = Math.max(...info.map((y) => y.stats[i]))
                    return (
                      <div key={x.p.id} className={cp.barLine}>
                        <span className={cp.bar}>
                          <span style={{ width: `${(x.stats[i] / max) * 100}%`, background: COLORS[k] }} />
                        </span>
                        <span className={cp.value} data-best={info.length > 1 && x.stats[i] === best ? true : undefined}>
                          {x.stats[i]}
                        </span>
                      </div>
                    )
                  })}
                </div>
              </div>
            ))}
            <div className={cp.statRow}>
              <span className={cp.statLabel}>Total</span>
              <div className={cp.totals} style={cols}>
                {info.map((x, k) => (
                  <span key={x.p.id} style={{ color: COLORS[k] }}>
                    {x.stats.reduce((a, b) => a + b, 0)}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {ctx.gen >= 3 && (
            <>
              <h2 className={styles.sectionTitle}>Talents</h2>
              <div className={cp.grid} style={cols}>
                {info.map((x) => (
                  <div key={x.p.id} className={`glass ${cp.cell}`}>
                    {x.abilities.map(([id, hidden]) => (
                      <span key={id}>
                        {core.abilityNames[id]?.fr}
                        {hidden && <span className={cp.muted}> (caché)</span>}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            </>
          )}

          <h2 className={styles.sectionTitle}>Faiblesses</h2>
          <div className={cp.grid} style={cols}>
            {info.map((x) => (
              <div key={x.p.id} className={`glass ${cp.cell}`}>
                {x.def.x4.length > 0 && <span className="readout">×4</span>}
                <span className={cp.chips}>
                  {x.def.x4.map((t) => (
                    <TypeChip key={t} type={typeKey(t)} size="sm" />
                  ))}
                </span>
                <span className="readout">×2</span>
                <span className={cp.chips}>
                  {x.def.x2.length ? x.def.x2.map((t) => <TypeChip key={t} type={typeKey(t)} size="sm" />) : <span className={cp.muted}>Aucune</span>}
                </span>
                {x.def.x0.length > 0 && (
                  <>
                    <span className="readout">Immunités</span>
                    <span className={cp.chips}>
                      {x.def.x0.map((t) => (
                        <TypeChip key={t} type={typeKey(t)} size="sm" />
                      ))}
                    </span>
                  </>
                )}
              </div>
            ))}
          </div>

          <h2 className={styles.sectionTitle}>Taille et poids</h2>
          <div className={cp.grid} style={cols}>
            {info.map((x) => (
              <div key={x.p.id} className={`glass ${cp.cell}`}>
                <span>{x.p.h !== undefined ? `${(x.p.h / 10).toLocaleString('fr-FR')} m` : '—'}</span>
                <span>{x.p.w != null ? `${(x.p.w / 10).toLocaleString('fr-FR')} kg` : x.p.key.endsWith('-gmax') ? '???,? kg' : '—'}</span>
              </div>
            ))}
          </div>

          <button className={`glass ${cp.clear}`} onClick={clear}>
            Vider le comparateur
          </button>
        </>
      )}
    </>
  )
}
