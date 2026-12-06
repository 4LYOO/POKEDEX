import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useDataFile, useMovesIndex } from '../data/hooks'
import { useData } from '../data/store'
import type { Pokemon } from '../data/schema'
import { typeKey } from '../data/types'
import { normalize } from '../lib/search'
import { useSettings } from '../state/settings'
import { createTeam } from '../team/store'
import { useBallTransition } from '../components/BallTransition'
import { BallLoader } from '../components/BallLoader'
import { PokemonImage } from '../components/pokedex/PokemonImage'
import { PageTitle } from '../components/ui/PageTitle'
import { TypeChip } from '../components/ui/TypeChip'
import styles from './pages.module.css'
import { BackTo } from '../champions/ui'
import { IconChevronRight } from '../components/icons'
import px from '../components/pokedex/pokedex.module.css'
import ch from './champions.module.css'

/** Contenu de public/data/champions.json (scripts/showdown.ts). */
export type ChampionsData = {
  source: { commit: string; date: string }
  regulations: { key: string; label: string; format: string; pokemon: number[]; items?: number[]; from?: string; to?: string }[]
  items: number[]
  moveChanges: { id: number; notes?: string[]; p?: [number | null, number | null]; a?: [number | null, number | null]; pp?: [number | null, number | null] }[]
  abilityChanges?: { id: number; notes: string[] }[]
  itemChanges?: { id: number; notes: string[] }[]
  abilities: number[]
}

/** « 2 décembre 2026 » ; la fin est exclue (le règlement s'arrête la veille au soir en Europe). */
const fmtDay = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
export const regulationPeriod = (r?: { from?: string; to?: string }) => (r?.from && r.to ? `Du ${fmtDay(r.from)} au ${fmtDay(r.to)}` : null)

type ItemEntry = { id: number; n: { fr: string; en: string }; cat?: string }
type AbilityEntry = { id: number; n: { fr: string; en: string }; d?: string; e?: string }
type RosterView = 'all' | 'new' | 'mega'

const RULES = [
  ['Combats en double (VGC)', '6 Pokémon inscrits, 4 choisis à chaque combat'],
  ['Combats en simple', '6 Pokémon inscrits, 3 choisis à chaque combat'],
  ['Niveau', 'Tous les Pokémon sont ramenés au niveau 50'],
  ['Clause d’espèce', 'Une seule fois chaque espèce (numéro du Pokédex)'],
  ['Clause d’objet', 'Chaque objet ne peut être tenu qu’une fois'],
  ['Interdits', 'Pokémon fabuleux et légendaires restreints'],
  ['Feuille d’équipe', 'Ouverte en VGC : talents, objets et attaques visibles par l’adversaire'],
  ['Mécaniques', 'Méga-Évolution ; ni Téracristal, ni Dynamax'],
] as const

const MECHANICS = [
  ['Points de stats', '66 points à répartir, 32 au maximum par stat (remplacent les EV).'],
  ['Valeurs individuelles', 'Toujours au maximum (31) : rien à entraîner.'],
  ['Nature', 'Appelée « Alignement statistique » dans le jeu : +10 % sur une stat, −10 % sur une autre.'],
  ['PV au niveau 50', 'Base + points de stats + 75.'],
  ['Autres stats au niveau 50', '(Base + points de stats + 20) × nature, arrondi à l’entier inférieur.'],
  ['PP', 'PP de base plafonnés à 20 ; en combat, 4 × (PP de base ÷ 5 + 1) : 5 → 8, 10 → 12, 15 → 16, 20 → 20.'],
] as const

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const fmtValue = (v: number | null, kind: 'p' | 'a' | 'pp') => (v === null ? (kind === 'a' ? 'Toujours' : '—') : kind === 'a' ? `${v} %` : String(v))

/** Règlement de Champions (module 04.5) ; avec mode « roster », liste des Pokémon autorisés (module 04.6). */
export function ChampionsRulesPage({ mode = 'rules' }: { mode?: 'rules' | 'roster' }) {
  const { core } = useData()
  const data = useDataFile<ChampionsData>('champions.json')
  const items = useDataFile<ItemEntry[]>('items.json')
  const abilities = useDataFile<AbilityEntry[]>('abilities.json')
  const moves = useMovesIndex(true)
  const navigate = useNavigate()
  const ballTransition = useBallTransition()
  const { settings, update } = useSettings()
  const [view, setView] = useState<RosterView>('all')
  const [q, setQ] = useState('')
  const [showItems, setShowItems] = useState(false)

  const current = data?.regulations[0]
  const previous = data?.regulations[1]

  const roster = useMemo(() => {
    if (!core || !current) return []
    const before = new Set(previous?.pokemon ?? [])
    const byId = new Map(core.pokemon.map((p) => [p.id, p]))
    const spById = new Map(core.species.map((s) => [s.id, s]))
    return current.pokemon
      .map((id) => byId.get(id))
      .filter((p): p is Pokemon => !!p)
      .map((p) => {
        const s = spById.get(p.sp)!
        const name = p.def ? s.n : (p.n ?? s.n)
        return { p, s, name, isNew: !before.has(p.id), mega: p.kind === 'mega' }
      })
      .sort((a, b) => a.s.id - b.s.id || Number(a.mega) - Number(b.mega) || a.p.id - b.p.id)
  }, [core, current, previous])

  const shown = useMemo(() => {
    const n = normalize(q)
    return roster.filter(
      (r) =>
        (view === 'all' || (view === 'new' && r.isNew) || (view === 'mega' && r.mega)) &&
        (n.length < 2 || normalize(r.name.fr).includes(n) || normalize(r.name.en).includes(n) || String(r.s.id) === n),
    )
  }, [roster, view, q])

  if (data === undefined) {
    return (
      <>
        <PageTitle code="04.5">Règlement</PageTitle>
        <div className={`glass hud ${styles.empty}`}>
          <h2>Données indisponibles</h2>
          <p>Les données de Pokémon Champions n’ont pas pu être chargées.</p>
        </div>
      </>
    )
  }
  if (!core || !data || !current) return <BallLoader label="Chargement…" />

  const speciesCount = new Set(roster.map((r) => r.s.id)).size
  const megaCount = roster.filter((r) => r.mega).length
  const newSpecies = new Set(roster.filter((r) => r.isNew && !r.mega).map((r) => r.s.id)).size
  const itemList = (items ?? []).filter((i) => data.items.includes(i.id))
  const megaStones = itemList.filter((i) => i.cat === 'mega-stones')
  const berries = itemList.filter((i) => i.cat?.includes('berr') || /^Baie /.test(i.n.fr))
  const others = itemList.filter((i) => !megaStones.includes(i) && !berries.includes(i))
  const isChampionsGame = settings.gameId === 'champions'
  // Objets autorisés qui ne l'étaient pas au règlement précédent
  const newItems = previous?.items ? itemList.filter((i) => !previous.items!.includes(i.id)) : []

  const selectChampions = () => {
    update('gameId', 'champions')
    update('version', '')
  }

  if (mode === 'roster')
    return (
      <>
        <BackTo to="/champions" />
        <PageTitle code="04.6">Pokémon autorisés</PageTitle>
        <p className={styles.subtitle}>
          {current.label} : {speciesCount} espèces, {megaCount} Méga-Évolutions
          {previous && newSpecies > 0 ? `, ${newSpecies} nouvelles espèces depuis le règlement ${previous.key}` : ''}.
        </p>
      <div className={px.segment} role="radiogroup" aria-label="Pokémon affichés">
        {(
          [
            ['all', `Tous (${roster.length})`],
            ['new', `Nouveaux (${roster.filter((r) => r.isNew).length})`],
            ['mega', `Méga (${megaCount})`],
          ] as const
        ).map(([v, label]) => (
          <button key={v} role="radio" aria-checked={view === v} onClick={() => setView(v)}>
            {label}
          </button>
        ))}
      </div>
      <input className={ch.search} placeholder="Rechercher (nom ou numéro)" value={q} onChange={(e) => setQ(e.target.value)} autoCorrect="off" spellCheck={false} />
      <div className={ch.grid}>
        {shown.map(({ p, name, isNew, mega }) => (
          <button key={p.id} className={`glass ${ch.mon}`} onClick={() => navigate(`/pokemon/${p.id}`)}>
            <span className={ch.monImg}>
              <PokemonImage id={p.id} kind="thumb" />
            </span>
            <span className={ch.monName}>{name.fr}</span>
            <span className={ch.monTypes}>
              {p.t.map((t) => (
                <TypeChip key={t} type={typeKey(t)} size="sm" />
              ))}
            </span>
            {(isNew || mega) && <span className={ch.badge}>{mega ? 'Méga' : 'Nouveau'}</span>}
          </button>
        ))}
        {shown.length === 0 && <p className={ch.muted}>Aucun Pokémon ne correspond.</p>}
      </div>
      </>
    )

  return (
    <>
      <BackTo to="/champions" />
      <PageTitle code="04.5">Règlement</PageTitle>
      <p className={styles.subtitle}>Règlement en vigueur, règles du format, mécaniques, attaques et objets.</p>

      <section className={`glass hud ${ch.hero}`}>
        <span className="readout">
          <span className="led" data-color="green" aria-hidden /> En vigueur
        </span>
        <h2 className={ch.reg}>{current.label}</h2>
        <p className={ch.format}>{current.format.replace('[Gen 9 Champions] ', '')}</p>
        {regulationPeriod(current) && <p className={ch.format}>{regulationPeriod(current)}</p>}
        <div className={ch.counters}>
          <span>
            <strong>{speciesCount}</strong> espèces
          </span>
          <span>
            <strong>{megaCount}</strong> Méga-Évolutions
          </span>
          <span>
            <strong>{data.items.length}</strong> objets
          </span>
        </div>
        {previous && newSpecies > 0 && (
          <p className={ch.note}>
            {newSpecies} espèces de plus qu’au règlement {previous.key}
            {newItems.length > 0 && `, ${newItems.length} nouveaux objets`}.
          </p>
        )}
        <div className={ch.actions}>
          <button
            className={styles.primary}
            onClick={() => {
              selectChampions()
              ballTransition(() => navigate('/pokedex'))
            }}
          >
            Pokédex de Champions
          </button>
          <button
            className={`glass ${ch.secondary}`}
            onClick={async () => {
              selectChampions()
              const team = await createTeam('champions')
              ballTransition(() => navigate(`/equipes/${team.id}`))
            }}
          >
            Nouvelle équipe
          </button>
        </div>
        {!isChampionsGame && <p className={ch.hint}>Ces boutons sélectionnent Champions comme jeu pour toute l’appli.</p>}
      </section>

      <h2 className={styles.sectionTitle}>Règles du format officiel</h2>
      <dl className={`glass hud ${ch.rules}`}>
        {RULES.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <h2 className={styles.sectionTitle}>Mécaniques propres à Champions</h2>
      <dl className={`glass hud ${ch.rules}`}>
        {MECHANICS.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>

      <h2 className={styles.sectionTitle}>Pokémon autorisés</h2>
      <div className={`glass hud ${styles.group}`}>
        <button className={styles.menuRow} onClick={() => navigate('/champions/autorises')}>
          <span>
            {roster.length} Pokémon et formes, dont {megaCount} Méga-Évolutions
            <span className={ch.desc}>Module 04.6 : liste complète, nouveautés du règlement, recherche</span>
          </span>
          <IconChevronRight />
        </button>
      </div>

      {data.moveChanges.length > 0 && (
        <>
          <h2 className={styles.sectionTitle}>Attaques modifiées</h2>
          <div className={`glass hud ${ch.table}`} role="table" aria-label="Attaques modifiées">
            <div className={ch.row} role="row" data-head>
              <span role="columnheader">Attaque</span>
              <span role="columnheader">Puiss.</span>
              <span role="columnheader">Préc.</span>
              <span role="columnheader">PP</span>
            </div>
            {data.moveChanges
              .map((c) => ({ c, m: moves?.find((m) => m.id === c.id) }))
              .sort((a, b) => (a.m?.n.fr ?? '').localeCompare(b.m?.n.fr ?? '', 'fr'))
              .map(({ c, m }) => (
                <button key={c.id} className={ch.row} role="row" onClick={() => navigate(`/index/attaques/${c.id}`)}>
                  <span role="cell" className={ch.moveName}>
                    {m?.n.fr ?? '…'}
                  </span>
                  {(['p', 'a', 'pp'] as const).map((k) => (
                    <span key={k} role="cell" className={ch.change}>
                      {c[k] ? (
                        <>
                          <s>{fmtValue(c[k]![0], k)}</s> {fmtValue(c[k]![1], k)}
                        </>
                      ) : (
                        <span className={ch.muted}>—</span>
                      )}
                    </span>
                  ))}
                  {c.notes && c.notes.length > 0 && (
                    <span role="cell" className={ch.notes}>
                      {c.notes.join(' · ')}
                    </span>
                  )}
                </button>
              ))}
          </div>
        </>
      )}

      {(['abilityChanges', 'itemChanges'] as const).map((k) =>
        data[k]?.length ? (
          <div key={k}>
            <h2 className={styles.sectionTitle}>{k === 'abilityChanges' ? 'Talents modifiés' : 'Objets modifiés'}</h2>
            <div className={`glass hud ${styles.group}`}>
              {data[k]!.map((c) => {
                const name = k === 'abilityChanges' ? abilities?.find((x) => x.id === c.id)?.n.fr : items?.find((x) => x.id === c.id)?.n.fr
                return (
                  <button key={c.id} className={styles.menuRow} onClick={() => navigate(`/index/${k === 'abilityChanges' ? 'talents' : 'objets'}/${c.id}`)}>
                    <span>
                      {name ?? '…'}
                      <span className={ch.desc}>{c.notes.join(' · ')}</span>
                    </span>
                    <IconChevronRight />
                  </button>
                )
              })}
            </div>
          </div>
        ) : null,
      )}

      {data.abilities.length > 0 && (
        <>
          <h2 className={styles.sectionTitle}>Talents inédits</h2>
          <div className={`glass hud ${styles.group}`}>
            {data.abilities.map((id) => {
              const a = abilities?.find((x) => x.id === id)
              return (
                <button key={id} className={styles.menuRow} onClick={() => navigate(`/index/talents/${id}`)}>
                  <span>
                    {a?.n.fr ?? '…'}
                    {a?.d && <span className={ch.desc}>{a.d}</span>}
                  </span>
                </button>
              )
            })}
          </div>
        </>
      )}

      <h2 className={styles.sectionTitle}>Objets autorisés</h2>
      <div className={`glass hud ${ch.items}`}>
        <p className={ch.muted}>
          {megaStones.length} Méga-Gemmes, {berries.length} baies et {others.length} autres objets.
        </p>
        {newItems.length > 0 && (
          <div className={ch.itemGroup}>
            <span className="readout">Nouveaux au règlement {current.key}</span>
            <div className={ch.chips}>
              {newItems.map((i) => (
                <button key={i.id} className={ch.chip} onClick={() => navigate(`/index/objets/${i.id}`)}>
                  {i.n.fr}
                </button>
              ))}
            </div>
          </div>
        )}
        <button className={`glass ${ch.secondary}`} aria-expanded={showItems} onClick={() => setShowItems((v) => !v)}>
          {showItems ? 'Masquer la liste' : 'Afficher la liste'}
        </button>
        {showItems &&
          (
            [
              ['Objets', others],
              ['Baies', berries],
              ['Méga-Gemmes', megaStones],
            ] as const
          ).map(([title, list]) => (
            <div key={title} className={ch.itemGroup}>
              <span className="readout">{title}</span>
              <div className={ch.chips}>
                {[...list]
                  .sort((a, b) => a.n.fr.localeCompare(b.n.fr, 'fr'))
                  .map((i) => (
                    <button key={i.id} className={ch.chip} onClick={() => navigate(`/index/objets/${i.id}`)}>
                      {i.n.fr}
                    </button>
                  ))}
              </div>
            </div>
          ))}
      </div>

      <p className={ch.source}>
        Source : Pokémon Showdown (mise à jour du {fmtDate(data.source.date)}). Le règlement suivant est pris en compte dès sa publication dans
        cette source.
      </p>
    </>
  )
}
