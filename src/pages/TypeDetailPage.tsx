import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { applyFilters, DEFAULT_FILTERS, DEFAULT_SORT } from '../data/filter'
import { attackGroups, defenseGroups, moveCategory, moveInGame, type MoveData } from '../data/fiche'
import { useDataFile, useEntries, useGameContext } from '../data/hooks'
import { pad } from '../data/labels'
import { useData } from '../data/store'
import { TYPE_ABBR, TYPE_NAMES, typeIdOf, typeKey, type TypeId } from '../data/types'
import { useListState } from '../state/listState'
import { useBallTransition } from '../components/BallTransition'
import { BallLoader } from '../components/BallLoader'
import { PokemonVisual } from '../components/pokedex/PokemonImage'
import { useListSprite } from '../data/media'
import { TypeChip } from '../components/ui/TypeChip'
import { IconBack } from '../components/icons'
import styles from './pages.module.css'
import px from '../components/pokedex/pokedex.module.css'
import ty from '../components/types/types.module.css'
import fi from './fiche.module.css'

const CATEGORY: Record<number, string> = { 1: 'Statut', 2: 'Physique', 3: 'Spéciale' }

/** Un type : efficacités, Pokémon et attaques de ce type (selon le jeu sélectionné). */
export function TypeDetailPage() {
  const { key } = useParams()
  const navigate = useNavigate()
  const ballTransition = useBallTransition()
  const { core } = useData()
  const ctx = useGameContext()
  const entries = useEntries()
  const { setFilters, order } = useListState()
  const moves = useDataFile<MoveData[]>('moves.json')
  const [tab, setTab] = useState<'pokemon' | 'moves'>('pokemon')
  const [moveSort, setMoveSort] = useState<'name' | 'power'>('name')
  const spriteOf = useListSprite()

  const typeId = key && key in TYPE_NAMES ? typeIdOf(key as TypeId) : null
  const rows = useMemo(
    () =>
      core && ctx && typeId
        ? applyFilters({ entries, filters: { ...DEFAULT_FILTERS, types: [typeId] }, sort: DEFAULT_SORT, ctx, moveLearners: null })
        : [],
    [core, ctx, entries, typeId],
  )

  if (!core || !ctx) return <BallLoader label="Chargement…" />
  if (!typeId) return <p>Type inconnu.</p>
  const tk = typeKey(typeId)
  const exists = core.types.find((t) => t.id === typeId)!
  const absent = exists.gen > ctx.gen

  const atk = attackGroups(core, typeId, ctx.gen)
  const def = defenseGroups(core, [typeId], ctx.gen)
  const chips = (list: number[]) =>
    list.length ? (
      <div className={ty.chips}>
        {list.map((t) => (
          <TypeChip key={t} type={typeKey(t)} size="sm" />
        ))}
      </div>
    ) : (
      <span className={fi.meta}>Aucun</span>
    )

  // Attaques de ce type telles qu'elles étaient dans le jeu (ex. Charme : Normal avant la 6e génération)
  const vgOrder = new Map(core.games.map((g) => [g.id, g.order]))
  const typeMoves = (moves ?? [])
    .filter((m) => m.gen <= ctx.gen)
    .map((m) => moveInGame(m, ctx.maxOrder, vgOrder))
    .filter((m) => m.t === typeId)
    .sort((a, b) => (moveSort === 'power' ? (b.p ?? -1) - (a.p ?? -1) : 0) || a.n.fr.localeCompare(b.n.fr, 'fr'))

  return (
    <div style={{ ['--t' as string]: `var(--type-${tk})` }}>
      <button className={`glass ${styles.iconButton}`} onClick={() => navigate(-1)} aria-label="Retour" style={{ marginBottom: 'var(--s-3)' }}>
        <IconBack />
      </button>

      <div className={`glass hud ${ty.typeHero}`}>
        <span className={ty.typeBadge}>{TYPE_ABBR[tk]}</span>
        <div>
          <span className="readout">Type · apparu en {exists.gen}e génération</span>
          <h1>
            {TYPE_NAMES[tk].fr} <span className="en">{TYPE_NAMES[tk].en}</span>
          </h1>
        </div>
      </div>

      {absent ? (
        <p className={ty.hint}>Ce type n’existe pas encore dans {ctx.game?.n.fr}.</p>
      ) : (
        <div className={ty.summary}>
          <div className={`glass ${ty.summaryBox}`}>
            <span className="readout">En attaque</span>
            <div className={ty.resultRow}>
              <span className={fi.meta}>Super efficace ×2</span>
              {chips(atk.x2)}
            </div>
            <div className={ty.resultRow}>
              <span className={fi.meta}>Peu efficace ×½</span>
              {chips(atk.x05)}
            </div>
            <div className={ty.resultRow}>
              <span className={fi.meta}>Sans effet ×0</span>
              {chips(atk.x0)}
            </div>
          </div>
          <div className={`glass ${ty.summaryBox}`}>
            <span className="readout">En défense</span>
            <div className={ty.resultRow}>
              <span className={fi.meta}>Vulnérable ×2</span>
              {chips(def.x2)}
            </div>
            <div className={ty.resultRow}>
              <span className={fi.meta}>Résiste ×½</span>
              {chips(def.x05)}
            </div>
            <div className={ty.resultRow}>
              <span className={fi.meta}>Immunisé ×0</span>
              {chips(def.x0)}
            </div>
          </div>
        </div>
      )}

      <div className={px.segment} role="tablist" style={{ marginTop: 'var(--s-5)' }}>
        <button role="tab" aria-checked={tab === 'pokemon'} onClick={() => setTab('pokemon')}>
          Pokémon ({rows.length})
        </button>
        <button role="tab" aria-checked={tab === 'moves'} onClick={() => setTab('moves')}>
          Attaques {moves ? `(${typeMoves.length})` : ''}
        </button>
      </div>

      <section className={`glass hud ${styles.group}`} style={{ padding: 'var(--s-2) var(--s-4)' }}>
        {tab === 'pokemon' && (
          <>
            <button
              className={ty.linkButton}
              onClick={() => {
                setFilters({ ...DEFAULT_FILTERS, types: [typeId] })
                ballTransition(() => navigate('/pokedex'))
              }}
            >
              Ouvrir dans le Pokédex avec tous les filtres
            </button>
            <div className={ty.list}>
              {rows.map((r) => (
                <button
                  key={r.e.p.id}
                  className={ty.row}
                  onClick={() => {
                    order.current = rows.map((x) => x.e.p.id)
                    navigate(`/pokemon/${r.e.p.id}`)
                  }}
                >
                  <span className={`display ${ty.rowImg}`}>
                    <PokemonVisual id={r.e.p.id} kind="thumb" sprite={spriteOf(r.e.p.id)} />
                  </span>
                  <span className={ty.rowMain}>
                    <span className={ty.rowName}>
                      <span className="num">{pad(r.e.s.id)}</span> {r.e.name.fr}
                    </span>
                    <span className={ty.chips}>
                      {r.types.map((t) => (
                        <TypeChip key={t} type={typeKey(t)} size="sm" />
                      ))}
                    </span>
                  </span>
                  <span className={ty.rowMeta}>{r.total}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {tab === 'moves' &&
          (moves === null ? (
            <BallLoader size={32} />
          ) : (
            <>
              <div className={px.segment} role="radiogroup" aria-label="Tri" style={{ marginTop: 'var(--s-2)' }}>
                <button role="radio" aria-checked={moveSort === 'name'} onClick={() => setMoveSort('name')}>
                  Nom
                </button>
                <button role="radio" aria-checked={moveSort === 'power'} onClick={() => setMoveSort('power')}>
                  Puissance
                </button>
              </div>
              <div className={ty.list}>
                {typeMoves.map((m) => (
                  <div key={m.id} className={ty.row}>
                    <span className={ty.rowMain}>
                      <span className={ty.rowName}>
                        {m.n.fr} {m.n.en !== m.n.fr && <span className="en">{m.n.en}</span>}
                      </span>
                      <span className={fi.meta}>
                        {CATEGORY[moveCategory(m, ctx.gen) ?? 0] ?? '—'} · Puiss. {m.p ?? '—'} · Préc. {m.a ?? '—'} · PP {m.pp ?? '—'}
                      </span>
                    </span>
                  </div>
                ))}
              </div>
            </>
          ))}
      </section>
      {ctx.game && <p className={fi.context}>Données affichées pour {ctx.game.n.fr}.</p>}
    </div>
  )
}
