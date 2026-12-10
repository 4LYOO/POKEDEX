import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import type { MoveData } from '../../data/fiche'
import { useDataFile } from '../../data/hooks'
import type { Core } from '../../data/schema'
import { TYPE_NAMES, typeKey } from '../../data/types'
import type { Team } from '../../team/model'
import { createTeam, updateTeam } from '../../team/store'
import { useBallTransition } from '../BallTransition'
import { ccPokemonUrl, ccTeamUrl, memberFromCC, setFromCC, tagLabel, useCoupCritique, type CCSet, type CCTeam } from '../../champions/coupcritique'
import type { MetaFormat } from '../../champions/meta'
import { KIND_LABEL, partnerReport, type Partner, type ReasonKind } from '../../champions/partners'
import { memberFromMeta, metaSet } from '../../champions/sets'
import { pokemonName } from '../../champions/ui'
import { PokemonImage } from '../pokedex/PokemonImage'
import { TypeChip } from '../ui/TypeChip'
import styles from '../../pages/pages.module.css'
import px from '../pokedex/pokedex.module.css'
import s from './partners.module.css'

type Named = { id: number; key?: string; n: { fr: string }; cat?: string }

/** Tris proposés : critère(s) dont les points classent la liste. */
const VIEWS: { key: string; label: string; kinds: ReasonKind[] | null }[] = [
  { key: 'all', label: 'Tous', kinds: null },
  { key: 'synergy', label: 'Synergie', kinds: ['synergy', 'tournament', 'community'] },
  { key: 'defense', label: 'Défense', kinds: ['defense'] },
  { key: 'offense', label: 'Attaque', kinds: ['offense'] },
  { key: 'role', label: 'Rôles', kinds: ['role', 'strategy'] },
]
const SHOWN = 8

/**
 * Partenaires suggérés (Champions) : diagnostic de l'équipe, propositions expliquées et triables, duos à ajouter
 * ensemble, équipes de tournoi proches. Calcul : src/champions/partners.ts.
 */
export function PartnerSuggestions({ core, team, meta, moves, items }: { core: Core; team: Team; meta: MetaFormat; moves: MoveData[]; items: Named[] | null | undefined }) {
  const navigate = useNavigate()
  const abilities = useDataFile<Named[]>('abilities.json')
  const community = useCoupCritique()
  const ballTransition = useBallTransition()
  const champions = useDataFile<{ regulations: { key: string; pokemon: number[] }[] }>('champions.json')
  const [view, setView] = useState('all')
  const [open, setOpen] = useState<number | null>(null)
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const slots = 6 - team.members.length

  const moveMap = useMemo(() => new Map(moves.map((m) => [m.id, m])), [moves])
  const report = useMemo(() => {
    if (!abilities || !champions) return null
    const ability = new Map(abilities.map((a) => [a.id, a]))
    return partnerReport({
      core,
      meta,
      members: team.members,
      format: team.format ?? 'doubles',
      moves: moveMap,
      abilityKey: (id) => ability.get(id)?.key,
      allowed: new Set(champions.regulations[0]?.pokemon ?? []),
      newcomers: new Set((champions.regulations[0]?.pokemon ?? []).filter((id) => champions.regulations[1] && !champions.regulations[1].pokemon.includes(id))),
      names: {
        pokemon: (id) => pokemonName(core, id),
        type: (t) => TYPE_NAMES[typeKey(t)]?.fr ?? '?',
        move: (id) => moveMap.get(id)?.n.fr ?? '?',
        ability: (id) => ability.get(id)?.n.fr ?? '?',
      },
      community,
    })
  }, [core, meta, team.members, team.format, moveMap, abilities, champions, community])
  if (!report) return null

  const v = VIEWS.find((x) => x.key === view)!
  const points = (p: Partner) => (v.kinds ? v.kinds.reduce((a, k) => a + p.by[k], 0) : p.score)
  const list = report.partners.filter((p) => points(p) > 0).sort((a, b) => points(b) - points(a))
  const shown = list.slice(0, more ? 24 : SHOWN)
  const max = Math.max(...list.map(points), 1)

  const taken = () => new Set(team.members.map((m) => m.item).filter((x): x is number => x !== null))
  const setOf = (id: number) => report.partners.find((x) => x.id === id)?.set
  const add = async (ids: number[]) => {
    if (busy || ids.length > slots) return
    setBusy(true)
    const items = taken()
    const members = [...team.members]
    for (const id of ids) {
      const e = setOf(id)
      if (!e) continue
      const m = memberFromMeta(core, e, items)
      if (m.item) items.add(m.item)
      members.push(m)
    }
    await updateTeam(team.id, { members })
    setBusy(false)
    setOpen(null)
  }
  // Ajout d'un Pokémon avec un set stratégique de Coup Critique (objet déjà tenu : objet suivant de l'auteur)
  const addCC = async (set: CCSet) => {
    if (busy || slots < 1) return
    setBusy(true)
    const held = taken()
    const patch = setFromCC(core, set)
    const item = set.items.find((x) => !held.has(x)) ?? null
    const m = { ...memberFromCC(core, { p: set.pokemon, item, ability: null, nature: null, moves: [], sp: [0, 0, 0, 0, 0, 0] }), ...patch, item }
    await updateTeam(team.id, { members: [...team.members, m] })
    setBusy(false)
    setOpen(null)
  }
  // Import d'une équipe Coup Critique complète (points de stats compris) dans une nouvelle équipe
  const importCC = async (t: CCTeam) => {
    const created = await createTeam('champions', `${t.name.slice(0, 32)} · Coup Critique`, t.format)
    await updateTeam(created.id, { members: t.members.map((m) => memberFromCC(core, m)) })
    ballTransition(() => navigate(`/equipes/${created.id}`))
  }
  const itemName = (id: number | null | undefined) => (id ? (items?.find((x) => x.id === id)?.n.fr ?? '?') : null)
  const abilityName = (id: number | null | undefined) => (id ? (abilities?.find((x) => x.id === id)?.n.fr ?? '?') : null)
  const d = report.diagnosis
  const kindsOf = (p: Partner) => (Object.keys(p.by) as ReasonKind[]).filter((k) => k !== 'usage' && k !== 'warning' && p.by[k] > 0)

  return (
    <>
      <h2 className={styles.sectionTitle}>Partenaires suggérés</h2>

      {team.members.length > 0 && (
        <div className={`glass hud ${s.diag}`}>
          <span className="readout">Ce que cherche votre équipe</span>
          {d.sharedWeak.length > 0 && (
            <div className={s.diagRow}>
              <span>Faiblesse partagée</span>
              <span className={s.diagVal}>
                {d.sharedWeak.map((t) => (
                  <TypeChip key={t} type={typeKey(t)} size="sm" />
                ))}
              </span>
            </div>
          )}
          {d.threats.length > 0 && (
            <div className={s.diagRow}>
              <span>Menaces du top 12 sans attaque super efficace</span>
              <span className={s.diagVal}>
                {d.threats.map((id) => (
                  <span key={id} className={s.mini} title={pokemonName(core, id)}>
                    <PokemonImage id={id} kind="thumb" />
                  </span>
                ))}
              </span>
            </div>
          )}
          {d.missingRoles.length > 0 && (
            <div className={s.diagRow}>
              <span>Rôles absents</span>
              <span className={s.diagVal}>
                {d.missingRoles.map((r) => (
                  <span key={r} className={s.tag}>
                    {r}
                  </span>
                ))}
              </span>
            </div>
          )}
          {d.strategies.length > 0 && (
            <div className={s.diagRow}>
              <span>Stratégies en place</span>
              <span className={s.diagVal}>
                {d.strategies.map((x) => (
                  <span key={x.label} className={s.tag} data-kind="strategy">
                    {x.label}
                  </span>
                ))}
              </span>
            </div>
          )}
          {!d.sharedWeak.length && !d.threats.length && !d.missingRoles.length && <p className={s.ok}>Aucun manque évident : les suggestions suivent surtout la synergie.</p>}
        </div>
      )}

      <div className={`${px.segment} ${s.views}`} role="radiogroup" aria-label="Trier les suggestions" data-noswipe>
        {VIEWS.map((x) => (
          <button key={x.key} role="radio" aria-checked={view === x.key} onClick={() => setView(x.key)}>
            {x.label}
          </button>
        ))}
      </div>

      <div className={s.list}>
        {shown.map((p, i) => {
          const isOpen = open === p.id
          const set = metaSet(core, p.set, taken())
          const reasons = p.reasons.filter((r) => r.kind !== 'usage' || isOpen)
          return (
            <div key={p.id} className={`glass ${s.card}`} data-open={isOpen || undefined}>
              <button className={s.head} onClick={() => setOpen(isOpen ? null : p.id)} aria-expanded={isOpen}>
                <span className={s.rank}>{i + 1}</span>
                <span className={s.img}>
                  <PokemonImage id={p.id} kind="thumb" />
                </span>
                <span className={s.main}>
                  <span className={s.name}>{pokemonName(core, p.id)}</span>
                  <span className={s.tags}>
                    {kindsOf(p).map((k) => (
                      <span key={k} className={s.tag} data-kind={k}>
                        {KIND_LABEL[k]}
                      </span>
                    ))}
                  </span>
                  <span className={s.bar} aria-hidden>
                    <span style={{ width: `${(points(p) / max) * 100}%` }} />
                  </span>
                </span>
                <span className={s.more} aria-hidden>
                  {isOpen ? '−' : '+'}
                </span>
              </button>
              <ul className={s.reasons}>
                {(isOpen ? reasons : reasons.slice(0, 2)).map((r, j) => (
                  <li key={j} data-kind={r.kind}>
                    {r.text}
                  </li>
                ))}
                {!isOpen && reasons.length > 2 && <li className={s.hint}>Toucher pour {reasons.length - 2} autre{reasons.length > 3 ? 's' : ''} raison{reasons.length > 3 ? 's' : ''} et le set</li>}
              </ul>
              {isOpen && set && (
                <div className={s.set}>
                  <span className="readout">Set le plus joué · {p.source}</span>
                  <p>
                    {[itemName(set.item), abilityName(set.ability)].filter(Boolean).join(' · ')}
                    <br />
                    {(set.moves ?? [])
                      .filter((x): x is number => x !== null)
                      .map((id) => moveMap.get(id)?.n.fr ?? '?')
                      .join(' · ')}
                  </p>
                  <div className={s.actions}>
                    {slots > 0 && (
                      <button className={styles.primary} disabled={busy} onClick={() => add([p.id])}>
                        Ajouter à l’équipe
                      </button>
                    )}
                    <button className={`glass ${s.secondary}`} onClick={() => navigate(`/champions/pokemon/${p.id}`)}>
                      Fiche méta
                    </button>
                  </div>
                </div>
              )}
              {isOpen && p.ccSets.length > 0 && (
                <div className={s.set}>
                  <span className="readout">Sets stratégiques Coup Critique</span>
                  {p.ccSets.slice(0, 4).map((cs) => (
                    <div key={cs.id} className={s.ccSet}>
                      <p>
                        <strong>{cs.name}</strong> · règlement {cs.regulation}
                        {cs.regulation !== (champions?.regulations[0]?.key ?? cs.regulation) && <span className={s.old}> (avant la mise à jour)</span>}
                        <br />
                        {[itemName(cs.items[0]), abilityName(cs.abilities[0])].filter(Boolean).join(' · ')}
                        <br />
                        {cs.moves
                          .map((opts) => opts[0])
                          .filter((x): x is number => !!x)
                          .map((id) => moveMap.get(id)?.n.fr ?? '?')
                          .join(' · ')}
                      </p>
                      <div className={s.actions}>
                        {slots > 0 && (
                          <button className={`glass ${s.secondary}`} disabled={busy} onClick={() => addCC(cs)}>
                            Ajouter avec ce set
                          </button>
                        )}
                        <a className={`glass ${s.secondary} ${s.link}`} href={ccPokemonUrl(cs.cc)} target="_blank" rel="noopener noreferrer">
                          Analyse sur Coup Critique
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )
        })}
        {list.length === 0 && <p className={s.ok}>Aucune suggestion pour ce critère.</p>}
      </div>
      {list.length > SHOWN && (
        <button className={`glass ${s.showMore}`} onClick={() => setMore(!more)}>
          {more ? 'Afficher moins' : `Afficher ${Math.min(24, list.length) - SHOWN} suggestions de plus`}
        </button>
      )}

      {slots >= 2 && report.combos.length > 0 && (
        <>
          <h2 className={styles.sectionTitle}>Duos à ajouter ensemble</h2>
          <div className={s.list}>
            {report.combos.map((c) => (
              <div key={c.ids.join('-')} className={`glass ${s.card}`}>
                <div className={s.duo}>
                  {c.ids.map((id, j) => (
                    <span key={id} className={s.duoMon}>
                      {j === 1 && (
                        <span className={s.plus} aria-hidden>
                          +
                        </span>
                      )}
                      <span className={s.img}>
                        <PokemonImage id={id} kind="thumb" />
                      </span>
                      <span className={s.name}>{pokemonName(core, id)}</span>
                    </span>
                  ))}
                </div>
                <ul className={s.reasons}>
                  {c.reasons.map((r, j) => (
                    <li key={j}>{r}</li>
                  ))}
                </ul>
                <div className={s.actions}>
                  <button className={styles.primary} disabled={busy} onClick={() => add(c.ids)}>
                    Ajouter les deux
                  </button>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {report.similar.length > 0 && (
        <>
          <h2 className={styles.sectionTitle}>Équipes de tournoi proches de la vôtre</h2>
          <div className={`glass hud ${s.similar}`}>
            {report.similar.map((t) => (
              <button key={`${t.tournament}-${t.placing}`} className={s.simRow} onClick={() => navigate(`/champions/tournois/${t.tournament}`)}>
                <span className={s.simHead}>
                  <strong>{t.placing === 1 ? '1er' : `${t.placing}e`}</strong> · {t.player} · {t.players} joueurs
                  <small>{t.tournamentName}</small>
                </span>
                <span className={s.simMons}>
                  {t.shared.map((id) => (
                    <span key={id} className={s.mini} data-shared>
                      <PokemonImage id={id} kind="thumb" />
                    </span>
                  ))}
                  {t.others.map((id) => (
                    <span key={id} className={s.mini}>
                      <PokemonImage id={id} kind="thumb" />
                    </span>
                  ))}
                </span>
              </button>
            ))}
          </div>
          <p className={s.source}>Pokémon cerclés : en commun avec votre équipe. Les autres sont des idées de compléments éprouvées en tournoi.</p>
        </>
      )}

      {report.similarCC.length > 0 && (
        <>
          <h2 className={styles.sectionTitle}>Équipes Coup Critique proches de la vôtre</h2>
          <div className={`glass hud ${s.similar}`}>
            {report.similarCC.map(({ team: t, shared, others }) => (
              <div key={t.id} className={s.simRow}>
                <span className={s.simHead}>
                  <strong>« {t.name} »</strong>
                  {t.certified && <span className={s.certified}>Certifiée</span>}
                  <small>
                    par {t.author} · {new Date(`${t.date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
                    {t.favorites > 0 && ` · ${t.favorites} favori${t.favorites > 1 ? 's' : ''}`}
                  </small>
                </span>
                {t.tags.length > 0 && (
                  <span className={s.tags}>
                    {t.tags.map((tag) => (
                      <span key={tag} className={s.tag} data-kind="community">
                        {tagLabel(tag)}
                      </span>
                    ))}
                  </span>
                )}
                <span className={s.simMons}>
                  {shared.map((id, i) => (
                    <span key={`s${i}`} className={s.mini} data-shared>
                      <PokemonImage id={id} kind="thumb" />
                    </span>
                  ))}
                  {others.map((id, i) => (
                    <span key={`o${i}`} className={s.mini}>
                      <PokemonImage id={id} kind="thumb" />
                    </span>
                  ))}
                </span>
                <span className={s.actions} style={{ padding: 0 }}>
                  <button className={`glass ${s.secondary}`} onClick={() => importCC(t)}>
                    Importer
                  </button>
                  <a className={`glass ${s.secondary} ${s.link}`} href={ccTeamUrl(t.id)} target="_blank" rel="noopener noreferrer">
                    Voir sur Coup Critique
                  </a>
                </span>
              </div>
            ))}
          </div>
          <p className={s.source}>Équipes publiées par la communauté Coup Critique pour le règlement en vigueur. « Importer » crée une nouvelle équipe avec leurs sets complets (points de stats compris) ; descriptions et conseils des auteurs sur le site.</p>
        </>
      )}

      <p className={s.source}>
        Chaque suggestion additionne des critères indépendants : partenaires fréquents dans les combats classés (Smogon) et dans toutes les équipes de tournoi publiées du règlement en vigueur (Limitless ; elles priment tant que les statistiques classées datent du règlement précédent),
        résistance aux faiblesses partagées (talent habituel compris), attaques habituelles contre les menaces du top 12 non couvertes, rôles absents,
        stratégies (climat, champ, Distorsion), équipes publiées sur Coup Critique et popularité. Une attaque ou un talent compte s’il figure dans au moins 25 % (attaque) ou 40 % (talent)
        des sets joués. Toucher « Ajouter » reprend le set le plus joué, avec un objet encore libre.
      </p>
    </>
  )
}
