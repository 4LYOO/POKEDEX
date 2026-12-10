import { useNavigate, useParams } from 'react-router-dom'
import { useDataFile, useMovesIndex } from '../../data/hooks'
import { useData } from '../../data/store'
import { typeKey } from '../../data/types'
import { CHAMPIONS_RULES, metaView, tierOf, useMeta } from '../../champions/meta'
import { useCoupCritique, withCCSpreads } from '../../champions/coupcritique'
import { memberFromMeta, spreadLabel } from '../../champions/sets'
import { BackTo, FormatSwitch, pct, pokemonName, ShareRow, useChampionsFormat } from '../../champions/ui'
import { createTeam, setMember, useTeams } from '../../team/store'
import { finalStats } from '../../team/rules'
import { useBallTransition } from '../../components/BallTransition'
import { BallLoader } from '../../components/BallLoader'
import { PokemonImage } from '../../components/pokedex/PokemonImage'
import { TypeChip } from '../../components/ui/TypeChip'
import { db } from '../../db/db'
import styles from '../pages.module.css'
import ch from '../champions.module.css'

type Named = { id: number; n: { fr: string } }

/** Fiche méta d'un Pokémon : usage, sets, répartitions, partenaires. */
export function MetaPokemonPage() {
  const { id } = useParams()
  const { core } = useData()
  const meta = useMeta()
  const items = useDataFile<Named[]>('items.json')
  const abilities = useDataFile<Named[]>('abilities.json')
  const moves = useMovesIndex(true)
  const navigate = useNavigate()
  const ballTransition = useBallTransition()
  const [format, setFormat] = useChampionsFormat()
  const teams = useTeams()
  const community = useCoupCritique()

  if (!core || meta === null) return <BallLoader label="Chargement…" />
  const pid = Number(id)
  const p = core.pokemon.find((x) => x.id === pid)
  const mv = metaView(meta, format)
  const f = mv?.f
  const rank = f ? f.pokemon.findIndex((x) => x.id === pid) : -1
  const raw = rank >= 0 ? f!.pokemon[rank] : undefined
  // Statistiques de tournoi sans points de stats : répartitions des équipes Coup Critique
  const entry = raw ? withCCSpreads(raw, community, format) : undefined
  const n = raw && 'n' in raw ? (raw.n as number) : null
  // Combats classés du règlement précédent (counters, répartitions) quand les tournois sont la référence
  const ladder = mv?.ladder?.pokemon.find((x) => x.id === pid)
  const name = (list: Named[] | null | undefined, i: number) => list?.find((x) => x.id === i)?.n.fr ?? '…'
  const nature = (i: number) => core.natures.find((n) => n.id === i)

  const addToTeam = async () => {
    if (!entry) return
    const member = memberFromMeta(core, entry)
    // Dernière équipe Champions du format avec une place libre, sinon nouvelle équipe
    const target = (teams ?? []).filter((t) => t.gameKey === 'champions' && (t.format ?? 'doubles') === format && t.members.length < 6).sort((a, b) => b.updatedAt - a.updatedAt)[0]
    const team = target ?? (await createTeam('champions', undefined, format))
    await setMember((await db.teams.get(team.id))!, team.members.length, member)
    ballTransition(() => navigate(`/equipes/${team.id}`))
  }

  if (!p) return <p>Pokémon introuvable.</p>

  return (
    <>
      <BackTo to="/champions/tier-list" />
      <section className={`glass hud ${ch.metaHead}`} style={{ ['--t' as string]: `var(--type-${typeKey(p.t[0])})` }}>
        <span className={`display ${ch.metaImg}`}>
          <PokemonImage id={pid} kind="art" />
        </span>
        <div className={ch.metaInfo}>
          <span className="readout">
            {entry ? `N° ${rank + 1} · Tier ${tierOf(entry.usage)}${mv?.fromTournaments ? ` · ${mv.regulation}` : ''}` : mv?.fromTournaments ? `Absent des tournois ${mv.regulation}` : 'Hors du top 150'}
          </span>
          <h1>{pokemonName(core, pid)}</h1>
          <span className={ch.monTypes}>
            {p.t.map((t) => (
              <TypeChip key={t} type={typeKey(t)} size="sm" />
            ))}
          </span>
          {entry && (
            <span className={ch.metaUsage}>
              {pct(entry.usage)} des équipes{n !== null ? ` de tournoi (${n} sur ${f!.fresh!.teams})` : ''}
            </span>
          )}
        </div>
      </section>
      <FormatSwitch value={format} onChange={setFormat} />
      <div className={ch.actions}>
        <button className={styles.primary} onClick={addToTeam} disabled={!entry}>
          Ajouter avec le set le plus joué
        </button>
        <button className={`glass ${ch.secondary}`} onClick={() => navigate(`/pokemon/${pid}`)}>
          Fiche Pokédex
        </button>
      </div>

      {!entry ? (
        <div className={`glass hud ${styles.empty}`}>
          <h2>Peu joué dans ce format</h2>
          <p>
            {mv?.fromTournaments
              ? `Ce Pokémon n’apparaît dans aucune des ${f!.fresh!.teams} équipes publiées des tournois du règlement ${mv.regulation}.`
              : 'Ce Pokémon n’apparaît pas parmi les 150 plus utilisés.'}
          </p>
        </div>
      ) : (
        <>
          {entry.natures && entry.natures.length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>Natures (tournois {mv?.regulation})</h2>
              <div className={`glass hud ${ch.block}`}>
                {entry.natures.map(([nid, share]) => (
                  <ShareRow key={nid} label={nature(nid)?.n.fr ?? '…'} share={share} />
                ))}
              </div>
            </>
          )}
          {entry.spreads.length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>
                Répartitions (nature et points de stats){entry.spreadSource === 'cc' ? ' · Coup Critique' : ''}
              </h2>
              <Spreads spreads={entry.spreads} />
              {entry.spreadSource === 'cc' && <p className={ch.source}>Les tournois ne publient pas les points de stats : répartitions des équipes publiées sur Coup Critique.</p>}
            </>
          )}
          {mv?.fromTournaments && ladder && ladder.spreads.length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>Répartitions en combats classés (règlement {mv.ladder!.statsRegulation})</h2>
              <Spreads spreads={ladder.spreads.slice(0, 4)} />
            </>
          )}

          <h2 className={styles.sectionTitle}>Attaques</h2>
          <div className={`glass hud ${ch.block}`}>
            {entry.moves.map(([m, share]) => (
              <ShareRow key={m} label={moves?.find((x) => x.id === m)?.n.fr ?? '…'} share={share} onClick={() => navigate(`/index/attaques/${m}`)} />
            ))}
          </div>

          <h2 className={styles.sectionTitle}>Objets</h2>
          <div className={`glass hud ${ch.block}`}>
            {entry.items.map(([i, share]) => (
              <ShareRow key={i} label={name(items, i)} share={share} onClick={() => navigate(`/index/objets/${i}`)} />
            ))}
          </div>

          <h2 className={styles.sectionTitle}>Talents</h2>
          <div className={`glass hud ${ch.block}`}>
            {entry.abilities.map(([a, share]) => (
              <ShareRow key={a} label={name(abilities, a)} share={share} onClick={() => navigate(`/index/talents/${a}`)} />
            ))}
          </div>

          <h2 className={styles.sectionTitle}>Partenaires fréquents{mv?.fromTournaments ? ` (tournois ${mv.regulation})` : ''}</h2>
          <div className={ch.grid}>
            {entry.teammates.map(([t, share]) => (
              <button key={t} className={`glass ${ch.mon}`} onClick={() => navigate(`/champions/pokemon/${t}`)}>
                <span className={ch.monImg}>
                  <PokemonImage id={t} kind="thumb" />
                </span>
                <span className={ch.monName}>{pokemonName(core, t)}</span>
                <span className={ch.usage}>{pct(share)}</span>
              </button>
            ))}
          </div>

          {(entry.counters.length ? entry.counters : (ladder?.counters ?? [])).length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>Ses counters{!entry.counters.length ? ` (combats classés, règlement ${mv?.ladder?.statsRegulation})` : ''}</h2>
              <div className={`glass hud ${ch.block}`}>
                {(entry.counters.length ? entry.counters : ladder!.counters).map(([c, score]) => (
                  <ShareRow key={c} label={pokemonName(core, c)} share={score} onClick={() => navigate(`/champions/pokemon/${c}`)} />
                ))}
              </div>
            </>
          )}
        </>
      )}
    </>
  )
}

function Spreads({ spreads }: { spreads: [number, number[], number][] }) {
  const { core } = useData()
  const { id } = useParams()
  const p = core?.pokemon.find((x) => x.id === Number(id))
  if (!core || !p) return null
  return (
    <div className={`glass hud ${ch.block}`}>
      {spreads.map(([n, sp, share], i) => {
        const nat = core.natures.find((x) => x.id === n)
        const stats = finalStats({ base: p.s, level: 50, evs: sp, ivs: [31, 31, 31, 31, 31, 31], nature: nat, rules: CHAMPIONS_RULES })
        return (
          <ShareRow
            key={i}
            label={
              <>
                <strong>{nat?.n.fr}</strong> {spreadLabel(sp)}
                {stats && <small className={ch.statsLine}>{stats.join(' / ')}</small>}
              </>
            }
            share={share}
          />
        )
      })}
    </div>
  )
}
