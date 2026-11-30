import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import type { MoveData } from '../../data/fiche'
import type { Core } from '../../data/schema'
import type { Team } from '../../team/model'
import { battleForm } from '../../team/analysis'
import { setMember } from '../../team/store'
import { championsAdvice, metaFor, partnerSuggestions, speedOf, useMeta } from '../../champions/meta'
import { memberFromMeta } from '../../champions/sets'
import { pct, pokemonName } from '../../champions/ui'
import { PokemonImage } from '../pokedex/PokemonImage'
import styles from '../../pages/pages.module.css'
import ch from '../../pages/champions.module.css'

type Named = { id: number; n: { fr: string }; cat?: string }

/** Aide à la construction pour Pokémon Champions : règles, menaces de la méta, vitesse, partenaires. */
export function ChampionsPanel({ core, team, moves, items }: { core: Core; team: Team; moves: MoveData[] | null | undefined; items: Named[] | null | undefined }) {
  const meta = useMeta()
  const navigate = useNavigate()
  const format = team.format ?? 'doubles'
  const f = meta?.formats.find((x) => x.key === format)
  const moveMap = useMemo(() => new Map((moves ?? []).map((m) => [m.id, m])), [moves])
  const isMegaStone = (id: number) => items?.find((x) => x.id === id)?.cat === 'mega-stones'

  const advice = championsAdvice({
    core,
    members: team.members,
    format,
    meta: f,
    moves: moveMap,
    itemName: (id) => items?.find((x) => x.id === id)?.n.fr ?? '?',
    pokemonName: (id) => pokemonName(core, id),
    isMegaStone,
  })

  // Vitesses : membres de l'équipe et menaces du top 15 (répartition la plus jouée)
  const speeds = [
    ...team.members.map((m) => ({ id: battleForm(core, m).id, speed: speedOf(core, battleForm(core, m), m.evs, m.nature), mine: true })),
    ...(f?.pokemon.slice(0, 15).map((t) => {
      const p = core.pokemon.find((x) => x.id === t.id)!
      return { id: t.id, speed: speedOf(core, p, t.spreads[0]?.[1] ?? [0, 0, 0, 0, 0, 0], t.spreads[0]?.[0] ?? null), mine: false }
    }) ?? []),
  ].sort((a, b) => b.speed - a.speed)

  const partners = f && team.members.length < 6 ? partnerSuggestions(core, f, team.members) : []
  const add = async (id: number) => {
    const entry = f?.pokemon.find((x) => x.id === id)
    if (!entry) return
    await setMember(team, team.members.length, memberFromMeta(core, entry))
  }

  return (
    <>
      <h2 className={styles.sectionTitle}>Conseils Champions</h2>
      <div className={`glass hud ${ch.advice}`}>
        {advice.map((a, i) => (
          <div key={i} className={ch.adviceRow} data-level={a.level}>
            <span className={ch.adviceDot} aria-hidden />
            <span>
              {a.title}
              {a.detail && <small>{a.detail}</small>}
            </span>
          </div>
        ))}
      </div>

      {f && team.members.length > 0 && (
        <>
          <h2 className={styles.sectionTitle}>Utilisation dans la méta</h2>
          <div className={`glass hud ${ch.block}`}>
            {team.members.map((m) => {
              const entry = metaFor(f, m)
              const id = battleForm(core, m).id
              return (
                <button key={m.uid} className={ch.shareRow} onClick={() => navigate(`/champions/pokemon/${entry?.id ?? id}`)}>
                  <span className={`${ch.shareLabel} ${ch.withImg}`}>
                    <span className={ch.miniImg}>
                      <PokemonImage id={id} kind="thumb" />
                    </span>
                    {pokemonName(core, id)}
                  </span>
                  <span className={ch.shareBar} aria-hidden>
                    <span style={{ width: `${(entry?.usage ?? 0) * 100}%` }} />
                  </span>
                  <span className={ch.sharePct}>{entry ? pct(entry.usage) : 'rare'}</span>
                </button>
              )
            })}
          </div>

          <h2 className={styles.sectionTitle}>Vitesse au niveau 50 (contre le top 15)</h2>
          <div className={`glass hud ${ch.block}`}>
            {speeds.map((s, i) => (
              <div key={`${s.id}-${i}`} className={ch.speedRow} data-mine={s.mine || undefined}>
                <span className={ch.miniImg}>
                  <PokemonImage id={s.id} kind="thumb" />
                </span>
                <span>
                  {pokemonName(core, s.id)}
                  {s.mine ? ' (mon équipe)' : ''}
                </span>
                <span className={ch.speedVal}>{s.speed}</span>
              </div>
            ))}
          </div>
          <p className={ch.source}>Adversaires : répartition la plus jouée de chaque Pokémon, sans modificateur (Vent Arrière, Mouchoir Choix…).</p>
        </>
      )}

      {partners.length > 0 && (
        <>
          <h2 className={styles.sectionTitle}>Partenaires suggérés</h2>
          <div className={ch.grid}>
            {partners.map((s) => (
              <button key={s.id} className={`glass ${ch.mon}`} onClick={() => add(s.id)} aria-label={`Ajouter ${pokemonName(core, s.id)} avec son set le plus joué`}>
                <span className={ch.monImg}>
                  <PokemonImage id={s.id} kind="thumb" />
                </span>
                <span className={ch.monName}>{pokemonName(core, s.id)}</span>
                <span className={ch.desc}>avec {s.with.map((w) => pokemonName(core, w)).join(', ')}</span>
                <span className={ch.usage}>+ Ajouter</span>
              </button>
            ))}
          </div>
          <p className={ch.source}>Souvent joués avec vos Pokémon dans les combats classés. Toucher ajoute le Pokémon avec son set le plus joué.</p>
        </>
      )}
    </>
  )
}
