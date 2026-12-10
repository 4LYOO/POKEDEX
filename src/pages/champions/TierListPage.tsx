import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../../data/store'
import { typeKey } from '../../data/types'
import { cores, metaView, tierOf, TIERS, tournamentCores, useMeta } from '../../champions/meta'
import { BackTo, FormatSwitch, pct, pokemonName, statsLag, useChampionsFormat, viewSource } from '../../champions/ui'
import { BallLoader } from '../../components/BallLoader'
import { PokemonImage } from '../../components/pokedex/PokemonImage'
import { PageTitle } from '../../components/ui/PageTitle'
import { TypeChip } from '../../components/ui/TypeChip'
import styles from '../pages.module.css'
import px from '../../components/pokedex/pokedex.module.css'
import ch from '../champions.module.css'

type View = 'pokemon' | 'cores'

/** Tier list : Pokémon classés par taux d'utilisation, cœurs d'équipe les plus joués. */
export function TierListPage() {
  const { core } = useData()
  const meta = useMeta()
  const navigate = useNavigate()
  const [format, setFormat] = useChampionsFormat()
  const [view, setView] = useState<View>('pokemon')

  if (!core || meta === null) return <BallLoader label="Chargement…" />
  const mv = metaView(meta, format)
  const f = mv?.f

  return (
    <>
      <BackTo to="/champions" />
      <PageTitle code="04.2">Tier list</PageTitle>
      <p className={styles.subtitle}>
        {mv?.fromTournaments ? 'Classement par part des équipes de tournoi.' : 'Classement par taux d’utilisation chez les joueurs les mieux classés.'}
        {meta && mv ? ` ${viewSource(meta, mv)}` : ''}
      </p>
      {!mv?.fromTournaments && statsLag(meta) && <p className={styles.subtitle}>{statsLag(meta)}</p>}
      <FormatSwitch value={format} onChange={setFormat} />
      <div className={px.segment} role="radiogroup" aria-label="Classement">
        <button role="radio" aria-checked={view === 'pokemon'} onClick={() => setView('pokemon')}>
          Pokémon
        </button>
        <button role="radio" aria-checked={view === 'cores'} onClick={() => setView('cores')}>
          Cœurs d’équipe
        </button>
      </div>

      {!f ? (
        <div className={`glass hud ${styles.empty}`}>
          <h2>Données indisponibles</h2>
        </div>
      ) : view === 'pokemon' ? (
        TIERS.map((t) => {
          const list = f.pokemon.filter((p) => tierOf(p.usage) === t.key)
          if (!list.length) return null
          return (
            <section key={t.key} className={ch.tier}>
              <h2 className={ch.tierHead} data-tier={t.key}>
                <span className={ch.tierBadge}>{t.key}</span>
                <span>{t.label}</span>
                <span className={ch.tierRule}>{t.min ? `≥ ${pct(t.min)}` : `< ${pct(0.02)}`}</span>
              </h2>
              <div className={ch.grid}>
                {list.map((p) => {
                  const pk = core.pokemon.find((x) => x.id === p.id)
                  return (
                    <button key={p.id} className={`glass ${ch.mon}`} onClick={() => navigate(`/champions/pokemon/${p.id}`)}>
                      <span className={ch.monImg}>
                        <PokemonImage id={p.id} kind="thumb" />
                      </span>
                      <span className={ch.monName}>{pokemonName(core, p.id)}</span>
                      <span className={ch.monTypes}>
                        {pk?.t.map((ty) => (
                          <TypeChip key={ty} type={typeKey(ty)} size="sm" />
                        ))}
                      </span>
                      <span className={ch.usage}>
                        {pct(p.usage)}
                        {'n' in p && <small> · {String(p.n)} éq.</small>}
                      </span>
                    </button>
                  )
                })}
              </div>
            </section>
          )
        })
      ) : (
        <>
          {mv?.fromTournaments && (
            <>
              <h2 className={styles.sectionTitle}>
                En tournoi, règlement {mv.regulation} ({f.fresh!.teams} équipes)
              </h2>
              <CoreList list={cores(f)} />
            </>
          )}
          {f.tournaments.length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>Dans le top 16 de {f.tournaments.length} grands tournois</h2>
              <div className={`glass hud ${ch.coreList}`}>
                {tournamentCores(f.tournaments).map((c, i) => (
                  <div key={`${c.a}-${c.b}`} className={ch.coreRow}>
                    <span className={ch.coreRank}>{i + 1}</span>
                    <CorePair a={c.a} b={c.b} />
                    <span className={ch.coreStat}>
                      {c.count} équipes
                      <small>meilleur : {c.best}ᵉ</small>
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
          <h2 className={styles.sectionTitle}>En combats classés{mv?.ladder ? ` (règlement ${mv.ladder.statsRegulation}, précédent)` : ''}</h2>
          <CoreList list={cores(mv?.ladder ?? f)} />
        </>
      )}
    </>
  )
}

function CoreList({ list }: { list: { a: number; b: number; share: number }[] }) {
  return (
    <div className={`glass hud ${ch.coreList}`}>
      {list.map((c, i) => (
        <div key={`${c.a}-${c.b}`} className={ch.coreRow}>
          <span className={ch.coreRank}>{i + 1}</span>
          <CorePair a={c.a} b={c.b} />
          <span className={ch.coreStat}>
            {pct(c.share)}
            <small>des équipes</small>
          </span>
        </div>
      ))}
    </div>
  )
}

function CorePair({ a, b }: { a: number; b: number }) {
  const { core } = useData()
  const navigate = useNavigate()
  if (!core) return null
  return (
    <span className={ch.corePair}>
      {[a, b].map((id) => (
        <button key={id} onClick={() => navigate(`/champions/pokemon/${id}`)}>
          <span className={ch.coreImg}>
            <PokemonImage id={id} kind="thumb" />
          </span>
          <span>{pokemonName(core, id)}</span>
        </button>
      ))}
    </span>
  )
}
