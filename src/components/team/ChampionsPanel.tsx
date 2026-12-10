import { ccSpreads, useCoupCritique } from '../../champions/coupcritique'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import type { MoveData } from '../../data/fiche'
import type { Core } from '../../data/schema'
import type { Team } from '../../team/model'
import { battleForm } from '../../team/analysis'
import { championsAdvice, metaFor, speedOf, useMeta } from '../../champions/meta'
import { pct, pokemonName } from '../../champions/ui'
import { PokemonImage } from '../pokedex/PokemonImage'
import { PartnerSuggestions } from './PartnerSuggestions'
import styles from '../../pages/pages.module.css'
import ch from '../../pages/champions.module.css'

type Named = { id: number; n: { fr: string }; cat?: string }

/** Aide à la construction pour Pokémon Champions : règles, menaces de la méta, vitesse, partenaires. */
export function ChampionsPanel({ core, team, moves, items }: { core: Core; team: Team; moves: MoveData[] | null | undefined; items: Named[] | null | undefined }) {
  const meta = useMeta()
  const community = useCoupCritique()
  const navigate = useNavigate()
  const format = team.format ?? 'doubles'
  const f0 = meta?.formats.find((x) => x.key === format)
  // Règlement des statistiques classées : s'il est antérieur, les tournois du règlement en vigueur servent de référence
  const f = f0 && meta ? { ...f0, statsRegulation: meta.sources.smogon.regulation } : undefined
  const lag = !!f?.fresh?.teams && !!f.statsRegulation && f.statsRegulation !== f.fresh.regulation
  const moveMap = useMemo(() => new Map((moves ?? []).map((m) => [m.id, m])), [moves])
  const isMegaStone = (id: number) => items?.find((x) => x.id === id)?.cat === 'mega-stones'

  const advice = championsAdvice({
    core,
    members: team.members,
    format,
    meta: f && lag ? { ...f, pokemon: f.fresh!.pokemon } : f,
    moves: moveMap,
    itemName: (id) => items?.find((x) => x.id === id)?.n.fr ?? '?',
    pokemonName: (id) => pokemonName(core, id),
    isMegaStone,
  })

  // Vitesses : membres de l'équipe et menaces du top 15 (répartition la plus jouée)
  const speeds = [
    ...team.members.map((m) => ({ id: battleForm(core, m).id, speed: speedOf(core, battleForm(core, m), m.evs, m.nature), mine: true })),
    // Top 15 du règlement en vigueur (tournois) si les statistiques classées sont en retard ; répartition classée si connue
    ...((lag ? f!.fresh!.pokemon : f?.pokemon)?.slice(0, 15).map((t) => {
      const p = core.pokemon.find((x) => x.id === t.id)!
      // Règlement en vigueur : répartition des équipes Coup Critique d'abord, sinon celle des combats classés
      const spread = (lag ? ccSpreads(community, t.id, format)[0] : undefined) ?? f?.pokemon.find((x) => x.id === t.id)?.spreads[0]
      return {
        id: t.id,
        speed: speedOf(core, p, spread?.[1] ?? [0, 0, 0, 0, 0, 0], spread?.[0] ?? t.natures?.[0]?.[0] ?? null),
        mine: false,
        guess: !spread,
      }
    }) ?? []),
  ].sort((a, b) => b.speed - a.speed)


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
                  {'guess' in s && s.guess ? ' *' : ''}
                </span>
                <span className={ch.speedVal}>{s.speed}</span>
              </div>
            ))}
          </div>
          <p className={ch.source}>
            Adversaires{lag ? ` : top 15 des tournois ${f!.fresh!.regulation}` : ''}, répartition la plus jouée de chaque Pokémon, sans modificateur (Vent Arrière, Mouchoir Choix…).
            {speeds.some((x) => 'guess' in x && x.guess) && ' * Répartition encore inconnue : vitesse sans points de stats, nature la plus jouée.'}
          </p>
        </>
      )}

      {f && moves && team.members.length < 6 && <PartnerSuggestions core={core} team={team} meta={f} moves={moves} items={items} />}
    </>
  )
}
