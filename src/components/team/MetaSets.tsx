import { useState } from 'react'
import { abilitiesInGen, type MoveData } from '../../data/fiche'
import type { Core } from '../../data/schema'
import type { ChampionsFormat, Member } from '../../team/model'
import { CHAMPIONS_GEN, metaView, useMeta } from '../../champions/meta'
import { baseOf, metaSet, spreadLabel } from '../../champions/sets'
import { pct, pokemonName } from '../../champions/ui'
import { ccPokemonUrl, setFromCC, useCoupCritique, withCCSpreads } from '../../champions/coupcritique'
import styles from '../../pages/pages.module.css'
import px from '../pokedex/pokedex.module.css'
import ch from '../../pages/champions.module.css'

type Named = { id: number; n: { fr: string } }

/**
 * Sets de la méta pour un membre (Pokémon Champions) : toucher une ligne l'applique.
 * Pour une espèce à Méga-Évolution, on choisit la forme (normale ou Méga) dont on veut les statistiques.
 */
export function MetaSets({
  core,
  member,
  format,
  moves,
  items,
  abilities,
  save,
}: {
  core: Core
  member: Member
  format: ChampionsFormat
  moves: MoveData[] | null | undefined
  items: Named[] | null | undefined
  abilities: Named[] | null | undefined
  save: (patch: Partial<Member>) => void
}) {
  const meta = useMeta()
  const community = useCoupCritique()
  const mv = metaView(meta, format)
  const f = mv?.f
  const sp = core.pokemon.find((p) => p.id === member.pokemonId)?.sp
  const entries = (f?.pokemon ?? []).filter((e) => core.pokemon.find((p) => p.id === e.id)?.sp === sp)
  const preferred = entries.find((e) => e.id === (member.mega ?? member.pokemonId)) ?? entries[0]
  const [chosen, setChosen] = useState<number | null>(null)
  const picked = entries.find((e) => e.id === chosen) ?? preferred
  // Statistiques de tournoi sans points de stats : répartitions des équipes Coup Critique
  const entry = picked ? withCCSpreads(picked, community, format) : undefined
  const name = (list: { id: number; n: { fr: string } }[] | null | undefined, id: number) => list?.find((x) => x.id === id)?.n.fr ?? '…'
  // Sets stratégiques de Coup Critique de l'espèce (formes Méga comprises), règlement le plus récent d'abord
  const ccSets = (community?.sets ?? [])
    .filter((x) => x.format === format && core.pokemon.find((p) => p.id === x.pokemon)?.sp === sp)
    .sort((a, b) => b.regulation.localeCompare(a.regulation) || b.date.localeCompare(a.date))
  const ccBlock = ccSets.length > 0 && (
    <>
      <h2 className={styles.sectionTitle}>Sets stratégiques Coup Critique</h2>
      <div className={`glass hud ${ch.block}`}>
        <p className={ch.muted}>Sets rédigés par la communauté Coup Critique. Toucher un set l’applique (premières options de l’auteur).</p>
        {ccSets.slice(0, 6).map((cs) => (
          <button key={cs.id} className={ch.shareRow} onClick={() => save(setFromCC(core, cs))}>
            <span className={ch.shareLabel}>
              <strong>{cs.name}</strong> · {pokemonName(core, cs.pokemon)} · règlement {cs.regulation}
              <small className={ch.desc}>
                {[name(items, cs.items[0]), name(abilities, cs.abilities[0])].join(' · ')} ·{' '}
                {cs.moves
                  .map((o) => o[0])
                  .filter(Boolean)
                  .map((id) => name(moves, id))
                  .join(', ')}
              </small>
            </span>
          </button>
        ))}
        <a className={ch.ccLink} href={ccPokemonUrl(ccSets[0].cc)} target="_blank" rel="noopener noreferrer">
          Analyses complètes sur Coup Critique
        </a>
      </div>
    </>
  )
  if (!f || !entry) return ccBlock || null

  const base = core.pokemon.find((p) => p.id === baseOf(core, entry.id).base)!
  const allowedAbilities = new Set(abilitiesInGen(base, CHAMPIONS_GEN).map(([id]) => id))
  const setMove = (id: number) => {
    if (member.moves.includes(id)) return
    const next = [...member.moves]
    const empty = next.indexOf(null)
    next[empty >= 0 ? empty : 3] = id
    save({ moves: next })
  }

  return (
    <>
      <h2 className={styles.sectionTitle}>
        Sets de la méta ({f.label.toLowerCase()}{mv?.fromTournaments ? `, tournois ${mv.regulation}` : ''})
      </h2>
      <div className={`glass hud ${ch.block}`}>
        {entries.length > 1 && (
          <div className={px.segment} role="radiogroup" aria-label="Forme">
            {entries.map((e) => (
              <button key={e.id} role="radio" aria-checked={e.id === entry.id} onClick={() => setChosen(e.id)}>
                {pokemonName(core, e.id)}
              </button>
            ))}
          </div>
        )}
        <p className={ch.muted}>
          {pct(entry.usage)} des équipes. Toucher une ligne l’applique à ce Pokémon.
        </p>
        <button className={styles.primary} style={{ width: '100%', margin: '8px 0' }} onClick={() => save(metaSet(core, entry))}>
          Appliquer le set le plus joué
        </button>

        {entry.spreads.length > 0 && <span className="readout">Répartitions{entry.spreadSource === 'cc' ? ' (équipes Coup Critique)' : ''}</span>}
        {entry.spreads.slice(0, 4).map(([n, sp, share], i) => (
          <button key={i} className={ch.shareRow} onClick={() => save({ nature: n, evs: sp.map((v) => Math.min(32, v)) })}>
            <span className={ch.shareLabel}>
              <strong>{core.natures.find((x) => x.id === n)?.n.fr}</strong> {spreadLabel(sp)}
            </span>
            <span className={ch.shareBar} aria-hidden>
              <span style={{ width: `${share * 100}%` }} />
            </span>
            <span className={ch.sharePct}>{pct(share)}</span>
          </button>
        ))}

        <span className="readout">Objets</span>
        {entry.items.slice(0, 5).map(([id, share]) => (
          <button key={id} className={ch.shareRow} aria-pressed={member.item === id} onClick={() => save({ item: id })}>
            <span className={ch.shareLabel}>{name(items, id)}</span>
            <span className={ch.shareBar} aria-hidden>
              <span style={{ width: `${share * 100}%` }} />
            </span>
            <span className={ch.sharePct}>{pct(share)}</span>
          </button>
        ))}

        {entry.abilities.some(([id]) => allowedAbilities.has(id)) && <span className="readout">Talents</span>}
        {entry.abilities
          .filter(([id]) => allowedAbilities.has(id))
          .map(([id, share]) => (
            <button key={id} className={ch.shareRow} aria-pressed={member.ability === id} onClick={() => save({ ability: id })}>
              <span className={ch.shareLabel}>{name(abilities, id)}</span>
              <span className={ch.shareBar} aria-hidden>
                <span style={{ width: `${share * 100}%` }} />
              </span>
              <span className={ch.sharePct}>{pct(share)}</span>
            </button>
          ))}

        <span className="readout">Attaques (ajoutées dans un emplacement libre)</span>
        {entry.moves.slice(0, 10).map(([id, share]) => (
          <button key={id} className={ch.shareRow} aria-pressed={member.moves.includes(id)} onClick={() => setMove(id)}>
            <span className={ch.shareLabel}>{name(moves, id)}</span>
            <span className={ch.shareBar} aria-hidden>
              <span style={{ width: `${share * 100}%` }} />
            </span>
            <span className={ch.sharePct}>{pct(share)}</span>
          </button>
        ))}
      </div>
      {ccBlock}
    </>
  )
}
