import { useDeferredValue, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useWindowVirtualizer } from '@tanstack/react-virtual'
import { activeFilterCount, applyFilters, DEFAULT_FILTERS, effectiveSortKey, type Entry, type Filters, type Row } from '../data/filter'
import type { GameContext } from '../data/games'
import { useEntries, useGameContext, useMoveLearners, useMovesIndex } from '../data/hooks'
import { FORM_LABELS, pad, ROMAN, SORT_LABELS, STAGE_LABELS, STAT_LABELS, STATUS_LABELS } from '../data/labels'
import type { Core } from '../data/schema'
import { useData } from '../data/store'
import { typeKey } from '../data/types'
import { useListState } from '../state/listState'
import { useSettings } from '../state/settings'
import { Ball } from '../components/balls/Ball'
import { BallLoader } from '../components/BallLoader'
import { FilterSheet } from '../components/pokedex/FilterSheet'
import { PokemonVisual } from '../components/pokedex/PokemonImage'
import { useListSprite, type GameSprite } from '../data/media'
import { SortSheet } from '../components/pokedex/SortSheet'
import { TypeChip } from '../components/ui/TypeChip'
import { IconFilter, IconGrid, IconList } from '../components/icons'
import { CAPTURE_LABELS, nextStatus, setCapture, useCaptures, useFavorites } from '../state/personal'
import type { CaptureStatus } from '../db/db'
import { CaptureBadge } from '../components/pokedex/CaptureBadge'
import { QuickActions } from '../components/pokedex/QuickActions'
import { useLongPress } from '../hooks/useLongPress'
import styles from './pages.module.css'
import px from '../components/pokedex/pokedex.module.css'

const GAP = 12

/** Largeur d'un élément, suivie au redimensionnement. */
/**
 * Largeur d'un élément qui peut n'apparaître qu'après coup (liste encore vide au premier affichage, ex. sélecteur de
 * membre d'équipe dont les Pokémon autorisés se chargent ensuite) : la mesure suit l'élément via une ref « callback ».
 */
function useWidth<T extends HTMLElement>(): [(el: T | null) => void, T | null, number] {
  const [el, setEl] = useState<T | null>(null)
  const [w, setW] = useState(0)
  useLayoutEffect(() => {
    if (!el) return
    const ro = new ResizeObserver(() => setW(el.clientWidth))
    ro.observe(el)
    setW(el.clientWidth)
    return () => ro.disconnect()
  }, [el])
  return [setEl, el, w]
}

export function PokedexPage() {
  const { core, error } = useData()
  if (error) {
    return (
      <div className={`glass hud ${styles.empty}`}>
        <Ball kind="poke" size={56} />
        <h2>Données indisponibles</h2>
        <p>Les données du Pokédex n’ont pas pu être chargées. Vérifiez la connexion lors de la première ouverture.</p>
      </div>
    )
  }
  if (!core) {
    return (
      <div className={px.loading}>
        <BallLoader label="Chargement du Pokédex…" />
      </div>
    )
  }
  return <PokedexList core={core} />
}

/** Mode « choix » : la liste sert à choisir un Pokémon (membre d'équipe). */
export type PickMode = {
  ctx: GameContext
  allowed?: (e: Entry) => boolean
  onPick: (pokemonId: number) => void
}

export function PokedexList({ core, pick }: { core: Core; pick?: PickMode }) {
  const navigate = useNavigate()
  const entries = useEntries()
  const globalCtx = useGameContext()!
  const ctx = pick?.ctx ?? globalCtx
  const { settings, update } = useSettings()
  const { filters, sort, setFilters, setSort, resetFilters, scroll, order } = useListState()
  const [sheet, setSheet] = useState<null | 'filters' | 'sort'>(null)
  const moveLearners = useMoveLearners(ctx.game ? filters.move : null, ctx)
  const moves = useMovesIndex(filters.move !== null)
  const spriteOf = useListSprite()
  // Suivi de capture : par jeu (désactivé en mode choix d'un membre d'équipe)
  const trackKey = !pick && ctx.game ? ctx.game.key : null
  const captures = useCaptures(trackKey ?? (filters.capture ? null : '__none__'))
  const favorites = useFavorites('pokemon')
  const [quick, setQuick] = useState<Entry | null>(null)

  // La saisie reste fluide : le filtrage suit avec un léger différé si besoin
  const query = useDeferredValue(filters.query)
  const rows = useMemo(
    () => applyFilters({ entries, filters: { ...filters, query }, sort, ctx, moveLearners, allowed: pick?.allowed, personal: { captures, favorites } }),
    [entries, filters, query, sort, ctx, moveLearners, pick?.allowed, captures, favorites],
  )
  const hasRegional = !!ctx.game || filters.dex !== null
  const sortKey = effectiveSortKey(sort, hasRegional)
  const showRegional = sortKey === 'regional'
  const isGrid = settings.listView === 'grid'
  const count = activeFilterCount(filters)

  // ---- Virtualisation (fenêtre entière)
  const [listRef, listEl, width] = useWidth<HTMLDivElement>()
  const cols = isGrid ? (width >= 900 ? 5 : width >= 600 ? 3 : 2) : 1
  const cardW = cols > 0 && width ? (width - GAP * (cols - 1)) / cols : 0
  const rowH = isGrid ? Math.round(cardW + 100 + GAP) : 72
  const rowCount = Math.ceil(rows.length / cols)
  const [margin, setMargin] = useState(0)
  useLayoutEffect(() => {
    if (listEl) setMargin(listEl.getBoundingClientRect().top + window.scrollY)
  }, [listEl, width, count, rows.length === 0])
  const virt = useWindowVirtualizer({ count: rowCount, estimateSize: () => rowH, overscan: 4, scrollMargin: margin })
  useEffect(() => virt.measure(), [rowH, virt])

  // ---- Retour depuis une fiche : position restaurée
  const restored = useRef(false)
  useLayoutEffect(() => {
    if (restored.current || !width) return
    restored.current = true
    if (scroll.current) window.scrollTo(0, scroll.current)
  }, [width, scroll])

  // Changement de filtre ou de tri : retour en haut de la liste
  const firstRun = useRef(true)
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false
      return
    }
    if (window.scrollY > margin) window.scrollTo(0, Math.max(0, margin - 140))
  }, [filters, sort, settings.gameId, settings.includeDlc])

  const open = (id: number) => {
    if (pick) return pick.onPick(id)
    scroll.current = window.scrollY
    order.current = rows.map((r) => r.e.p.id)
    navigate(`/pokemon/${id}`)
  }

  const chips = activeChips(core, filters, moves, setFilters)

  return (
    <>
      <div className={styles.toolbar}>
        <label className={`glass ${styles.search}`}>
          <span className={styles.searchLens} aria-hidden />
          <input
            type="search"
            placeholder="Nom, numéro…"
            aria-label="Rechercher un Pokémon par nom (français ou anglais) ou numéro"
            value={filters.query}
            onChange={(e) => setFilters({ query: e.target.value })}
            enterKeyHint="search"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          {filters.query && (
            <button className={px.clear} onClick={() => setFilters({ query: '' })} aria-label="Effacer la recherche">
              ×
            </button>
          )}
        </label>
        <button
          className={`glass ${styles.iconButton}`}
          onClick={() => update('listView', isGrid ? 'list' : 'grid')}
          aria-label={isGrid ? 'Afficher en liste' : 'Afficher en grille'}
        >
          {isGrid ? <IconList /> : <IconGrid />}
        </button>
      </div>

      <div className={styles.chips}>
        <button className={`glass ${styles.chip}`} data-active={count > 0 || undefined} onClick={() => setSheet('filters')}>
          <IconFilter /> Filtres{count > 0 && <span className={px.badge}>{count}</span>}
        </button>
        <button className={`glass ${styles.chip}`} onClick={() => setSheet('sort')}>
          {SORT_LABELS[sortKey]} {sort.dir === 1 ? '↑' : '↓'}
        </button>
        {chips.map((c) => (
          <button key={c.key} className={`glass ${styles.chip} ${px.activeChip}`} onClick={c.remove} aria-label={`Retirer le filtre ${c.label}`}>
            {c.label} <span className={px.chipX}>×</span>
          </button>
        ))}
      </div>

      <div className={styles.count}>
        <span className="readout">
          <span className="led" aria-hidden />
          {rows.length} {rows.length > 1 ? 'Pokémon' : 'Pokémon'}
          {ctx.game ? ` · ${ctx.game.n.fr}` : ''}
        </span>
        <span className={styles.countLine} aria-hidden />
        {count > 0 && (
          <button className={px.resetLink} onClick={resetFilters}>
            Réinitialiser les filtres
          </button>
        )}
        {!pick && ctx.game && count === 0 && (
          <button className={px.resetLink} onClick={() => update('gameId', 'all')}>
            Tous les jeux
          </button>
        )}
      </div>

      {rows.length === 0 ? (
        <div className={`glass hud ${styles.empty}`}>
          <Ball kind="poke" size={56} />
          <h2>Aucun Pokémon</h2>
          <p>
            {filters.query ? `Aucun résultat pour « ${filters.query} »` : 'Aucun Pokémon ne correspond à ces filtres'}
            {ctx.game ? ` dans ${ctx.game.n.fr}.` : '.'}
          </p>
          <div className={px.emptyActions}>
            {filters.query && (
              <button className={`glass ${styles.secondary}`} onClick={() => setFilters({ query: '' })}>
                Effacer la recherche
              </button>
            )}
            {count > 0 && (
              <button className={`glass ${styles.secondary}`} onClick={resetFilters}>
                Réinitialiser les filtres
              </button>
            )}
          </div>
        </div>
      ) : (
        <div
          ref={listRef}
          className={isGrid ? undefined : `glass hud ${styles.list}`}
          style={{ height: virt.getTotalSize(), position: 'relative' }}
        >
          {virt.getVirtualItems().map((vr) => {
            const slice = rows.slice(vr.index * cols, vr.index * cols + cols)
            return (
              <div
                key={vr.key}
                className={isGrid ? px.gridRow : undefined}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  right: 0,
                  height: isGrid ? rowH - GAP : rowH,
                  transform: `translateY(${vr.start - margin}px)`,
                  gridTemplateColumns: isGrid ? `repeat(${cols}, minmax(0, 1fr))` : undefined,
                }}
              >
                {slice.map((r) =>
                  isGrid ? (
                    <Card key={r.e.p.id} row={r} regional={showRegional} english={settings.showEnglish} onOpen={open} sprite={spriteOf(r.e.p.id)} status={captures?.get(r.e.s.id)} favorite={!!favorites?.has(r.e.p.id)} onStatus={trackKey ? () => setCapture(trackKey, r.e.s.id, nextStatus(captures?.get(r.e.s.id))) : null} onLong={pick ? null : () => setQuick(r.e)} />
                  ) : (
                    <ListRow key={r.e.p.id} row={r} regional={showRegional} english={settings.showEnglish} onOpen={open} sprite={spriteOf(r.e.p.id)} status={captures?.get(r.e.s.id)} favorite={!!favorites?.has(r.e.p.id)} onStatus={trackKey ? () => setCapture(trackKey, r.e.s.id, nextStatus(captures?.get(r.e.s.id))) : null} onLong={pick ? null : () => setQuick(r.e)} />
                  ),
                )}
              </div>
            )
          })}
        </div>
      )}

      {sheet === 'filters' && (
        <FilterSheet
          core={core}
          ctx={ctx}
          filters={filters}
          setFilters={setFilters}
          reset={resetFilters}
          count={rows.length}
          onClose={() => setSheet(null)}
        />
      )}
      {quick && (
        <QuickActions
          entry={quick}
          gameKey={trackKey}
          gameName={ctx.game?.n.fr ?? null}
          status={captures?.get(quick.s.id)}
          favorite={!!favorites?.has(quick.p.id)}
          onClose={() => setQuick(null)}
        />
      )}
      {sheet === 'sort' && <SortSheet sort={sort} setSort={setSort} hasRegional={hasRegional} onClose={() => setSheet(null)} />}
    </>
  )
}

type ItemProps = {
  row: Row
  regional: boolean
  english: boolean
  onOpen: (id: number) => void
  sprite: GameSprite | null
  status: CaptureStatus | undefined
  favorite: boolean
  /** Saisie rapide du statut (null : pas de jeu sélectionné) */
  onStatus: (() => void) | null
  onLong: (() => void) | null
}

/** Bouton de statut de capture (un toucher : vu → capturé → shiny → rien). */
function StatusButton({ status, onStatus, list }: { status: CaptureStatus | undefined; onStatus: () => void; list?: boolean }) {
  return (
    <button
      className={`${px.statusButton} ${list ? px.listStatus : ''}`}
      data-status={status}
      onClick={onStatus}
      aria-label={`Suivi : ${status ? CAPTURE_LABELS[status] : 'non noté'} (toucher pour changer)`}
    >
      <CaptureBadge status={status} />
    </button>
  )
}

function numberLabel(row: Row, regional: boolean) {
  return regional && row.regional !== null ? `N° ${pad(row.regional, 3)}` : `N° ${pad(row.e.s.id)}`
}

function Card({ row, regional, english, onOpen, sprite, status, favorite, onStatus, onLong }: ItemProps) {
  const { e, types } = row
  const long = useLongPress(() => onLong?.())
  return (
    <div className={px.itemWrap}>
      <button
        className={`glass hud ${styles.card} ${px.card}`}
        style={{ ['--t' as string]: `var(--type-${typeKey(types[0])})` }}
        onClick={() => !long.wasLong() && onOpen(e.p.id)}
        {...(onLong ? long.handlers : {})}
      >
        <div className={`display ${styles.art}`}>
          <PokemonVisual id={e.p.id} kind="art" sprite={sprite} className={styles.artImg} spriteClassName={px.gridSprite} />
        </div>
        <span className={`readout ${styles.cardNum}`}>{numberLabel(row, regional)}</span>
        <span className={`${styles.cardName} ${px.name}`}>
          <span className={px.ellipsis}>{e.name.fr}</span>
          {english && e.name.en !== e.name.fr && <span className={`en ${px.ellipsis}`}>{e.name.en}</span>}
        </span>
        <span className={styles.types}>
          {types.map((t) => (
            <TypeChip key={t} type={typeKey(t)} size="sm" />
          ))}
        </span>
      </button>
      {favorite && <span className={px.favMark} aria-label="Favori" />}
      {onStatus && <StatusButton status={status} onStatus={onStatus} />}
    </div>
  )
}

function ListRow({ row, regional, english, onOpen, sprite, status, favorite, onStatus, onLong }: ItemProps) {
  const { e, types, total } = row
  const long = useLongPress(() => onLong?.())
  return (
    <div className={px.itemWrap}>
      <button
        className={`${styles.listRow} ${px.listRow}`}
        style={{ ['--t' as string]: `var(--type-${typeKey(types[0])})` }}
        onClick={() => !long.wasLong() && onOpen(e.p.id)}
        {...(onLong ? long.handlers : {})}
      >
        <span className={`display ${styles.listSprite}`}>
          <PokemonVisual id={e.p.id} kind="thumb" sprite={sprite} className={styles.listImg} />
        </span>
        <span className={styles.listMain}>
          <span className={`${styles.listName} ${px.ellipsis}`}>
            <span className="num">{numberLabel(row, regional).replace('N° ', '')}</span> {e.name.fr}{' '}
            {english && e.name.en !== e.name.fr && <span className="en">{e.name.en}</span>}
            {favorite && <span className={px.favDot} aria-label="Favori" />}
          </span>
          <span className={styles.types}>
            {types.map((t) => (
              <TypeChip key={t} type={typeKey(t)} size="sm" />
            ))}
          </span>
        </span>
        <span className={styles.listTotal} style={onStatus ? { marginRight: 48 } : undefined}>
          {total}
        </span>
      </button>
      {onStatus && <StatusButton status={status} onStatus={onStatus} list />}
    </div>
  )
}

/** Puces des filtres actifs, chacune supprimable d'un toucher. */
function activeChips(
  core: Core,
  f: Filters,
  moves: { id: number; n: { fr: string } }[] | null,
  set: (patch: Partial<Filters>) => void,
) {
  const chips: { key: string; label: string; remove: () => void }[] = []
  const regionNames = core.labels.regions as Record<string, { fr: string }>
  if (f.dex !== null) {
    const d = core.pokedexes.find((x) => x.id === f.dex)
    chips.push({ key: 'dex', label: `Pokédex ${d?.n.fr ?? ''}`, remove: () => set({ dex: null }) })
  }
  for (const t of f.types) {
    const name = core.types.find((x) => x.id === t)?.n.fr ?? ''
    chips.push({ key: `t${t}`, label: f.typeMode === 'exact' ? `${name} (exact)` : name, remove: () => set({ types: f.types.filter((x) => x !== t) }) })
  }
  for (const r of f.regions) chips.push({ key: `r${r}`, label: regionNames[r]?.fr ?? r, remove: () => set({ regions: f.regions.filter((x) => x !== r) }) })
  for (const g of f.gens) chips.push({ key: `g${g}`, label: `Gén. ${ROMAN[g]}`, remove: () => set({ gens: f.gens.filter((x) => x !== g) }) })
  if (f.ability !== null) chips.push({ key: 'ab', label: core.abilityNames[f.ability]?.fr ?? 'Talent', remove: () => set({ ability: null }) })
  if (f.move !== null)
    chips.push({ key: 'mv', label: moves?.find((m) => m.id === f.move)?.n.fr ?? 'Attaque', remove: () => set({ move: null }) })
  for (const [k, r] of Object.entries(f.stats)) {
    if (!r || (r.min === undefined && r.max === undefined)) continue
    const label = k === 'total' ? 'Total' : STAT_LABELS[Number(k)]
    const text = r.min !== undefined && r.max !== undefined ? `${label} ${r.min}–${r.max}` : r.min !== undefined ? `${label} ≥ ${r.min}` : `${label} ≤ ${r.max}`
    chips.push({ key: `s${k}`, label: text, remove: () => set({ stats: { ...f.stats, [k]: undefined } }) })
  }
  for (const st of f.status) chips.push({ key: `st${st}`, label: STATUS_LABELS[st], remove: () => set({ status: f.status.filter((x) => x !== st) }) })
  for (const st of f.stages) chips.push({ key: `sg${st}`, label: STAGE_LABELS[st], remove: () => set({ stages: f.stages.filter((x) => x !== st) }) })
  for (const k of Object.keys(f.forms) as (keyof Filters['forms'])[]) {
    if (f.forms[k] === DEFAULT_FILTERS.forms[k]) continue
    chips.push({
      key: `f${k}`,
      label: f.forms[k] ? FORM_LABELS[k] : `Sans ${FORM_LABELS[k].toLowerCase()}`,
      remove: () => set({ forms: { ...f.forms, [k]: DEFAULT_FILTERS.forms[k] } }),
    })
  }
  if (f.capture)
    chips.push({ key: 'cap', label: { missing: 'Manquants', seen: 'Vus', caught: 'Capturés', shiny: 'Shiny' }[f.capture], remove: () => set({ capture: null }) })
  if (f.favorites) chips.push({ key: 'fav', label: 'Favoris', remove: () => set({ favorites: false }) })
  return chips
}
