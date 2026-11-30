import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useData } from '../../data/store'
import { useDataFile } from '../../data/hooks'
import px from '../../components/pokedex/pokedex.module.css'
import { rateLabel, useWorld, useWorldGame, type Place } from '../../world/world'
import { BackTo } from '../../champions/ui'
import { BallLoader } from '../../components/BallLoader'
import { PokemonImage } from '../../components/pokedex/PokemonImage'
import { PageTitle } from '../../components/ui/PageTitle'
import { Sheet } from '../../components/ui/Sheet'
import { WorldGamePicker, WorldSource } from './WorldUi'
import styles from '../pages.module.css'
import w from './world.module.css'

const CELL_X = 96
const CELL_Y = 68
const DIRS: ['n' | 's' | 'e' | 'w', string][] = [
  ['n', 'Nord'],
  ['s', 'Sud'],
  ['e', 'Est'],
  ['w', 'Ouest'],
]
const kindOf = (p: Place) => (p.kind === 'ville' || p.kind === 'village' ? 'city' : p.kind === 'route' ? 'route' : 'place')

/**
 * Carte interactive : plan schématique du jeu, construit à partir des sorties de chaque lieu (nord, sud, est, ouest).
 * Toucher un lieu ouvre sa fiche : Pokémon sauvages et taux, objets, accès.
 */
export function MapPage() {
  const [game, setGame] = useWorldGame()
  const world = useWorld(game)
  const [params, setParams] = useSearchParams()
  const [zoom, setZoom] = useState(0.8)
  const scroller = useRef<HTMLDivElement>(null)
  const selectedId = params.get('lieu')
  const gameMaps = useDataFile<GameMaps>(`maps/${game}.json`)?.maps
  const [view, setView] = useState<number | 'plan'>(0)
  useEffect(() => setView(0), [game])
  const currentMap = view !== 'plan' ? gameMaps?.[view] : undefined
  const select = (id: string | null) => setParams(id ? { lieu: id } : {}, { replace: true })

  const places = world?.places ?? []
  const byId = useMemo(() => new Map(places.map((p) => [p.id, p])), [places])
  const onMap = places.filter((p) => p.xy)
  const offMap = places.filter((p) => !p.xy).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  const cols = Math.max(1, ...onMap.map((p) => p.xy![0] + 1))
  const rows = Math.max(1, ...onMap.map((p) => p.xy![1] + 1))
  // Lieux placés sur au moins une des cartes du jeu (Galar, Couronneige, Isolarmure…)
  const zoneIds = new Set((gameMaps ?? []).flatMap((m) => m.zones.map((z) => z.id)))
  const listed = (currentMap ? places.filter((p) => !zoneIds.has(p.id)) : offMap).sort((a, b) => a.name.localeCompare(b.name, 'fr'))
  const center = (p: Place) => [(p.xy![0] + 0.5) * CELL_X, (p.xy![1] + 0.5) * CELL_Y] as const

  // À l'ouverture d'un jeu : vue centrée sur le plan
  useEffect(() => {
    const el = scroller.current
    if (!el || selectedId) return
    el.scrollTo({ left: (cols * CELL_X * zoom - el.clientWidth) / 2, top: (rows * CELL_Y * zoom - el.clientHeight) / 2 })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [world])

  // Le lieu demandé (ex. depuis la page Objets) est centré
  useEffect(() => {
    const p = selectedId ? byId.get(selectedId) : undefined
    const el = scroller.current
    if (!p?.xy || !el) return
    const [x, y] = center(p)
    el.scrollTo({ left: x * zoom - el.clientWidth / 2, top: y * zoom - el.clientHeight / 2, behavior: 'smooth' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, world])

  const edges = useMemo(() => {
    const seen = new Set<string>()
    const out: [Place, Place][] = []
    for (const p of onMap)
      for (const list of Object.values(p.exits ?? {}))
        for (const id of list ?? []) {
          const q = byId.get(id)
          if (!q?.xy) continue
          const k = [p.id, q.id].sort().join('|')
          if (!seen.has(k)) {
            seen.add(k)
            out.push([p, q])
          }
        }
    return out
  }, [onMap, byId])

  const selected = selectedId ? byId.get(selectedId) : undefined

  return (
    <>
      <BackTo to="/plus" />
      <PageTitle code="05.9">Carte interactive</PageTitle>
      <p className={styles.subtitle}>Plan des lieux reliés entre eux. Touchez un lieu pour voir ses Pokémon, ses objets et ses accès.</p>
      <WorldGamePicker value={game} onChange={(g) => (setGame(g), select(null))} />

      {world === null ? (
        <BallLoader label="Chargement…" />
      ) : world === undefined ? (
        <p className={w.muted}>Données indisponibles pour ce jeu.</p>
      ) : (
        <>
          {gameMaps && gameMaps.length > 0 && (
            <div className={px.segment} role="radiogroup" aria-label="Affichage" data-noswipe>
              {gameMaps.map((m, i) => (
                <button key={m.file} role="radio" aria-checked={view === i} onClick={() => setView(i)}>
                  {mapLabel(gameMaps, i)}
                </button>
              ))}
              <button role="radio" aria-checked={view === 'plan'} onClick={() => setView('plan')}>
                Plan
              </button>
            </div>
          )}
          {currentMap ? (
            <GameMap map={currentMap} byId={byId} selectedId={selectedId} onSelect={select} />
          ) : (
            <>
              <div className={w.mapTools}>
                <span className={w.legend}>
                  <i data-kind="city" /> Ville <i data-kind="route" /> Route <i data-kind="place" /> Lieu
                </span>
                <span className={w.zoom}>
                  <button className="glass" onClick={() => setZoom((z) => Math.max(0.4, z - 0.2))} aria-label="Dézoomer">
                    −
                  </button>
                  <button className="glass" onClick={() => setZoom((z) => Math.min(1.6, z + 0.2))} aria-label="Zoomer">
                    +
                  </button>
                </span>
              </div>
              {onMap.length === 0 ? (
                <p className={w.muted}>Les lieux de ce jeu ne sont pas reliés entre eux dans la source : utilisez la liste ci-dessous.</p>
              ) : (
                <div ref={scroller} className={`display ${w.map}`} data-noswipe>
                  <svg
                    width={cols * CELL_X * zoom}
                    height={rows * CELL_Y * zoom}
                    viewBox={`0 0 ${cols * CELL_X} ${rows * CELL_Y}`}
                    role="img"
                    aria-label="Carte des lieux"
                  >
                    {edges.map(([a, b]) => {
                      const [x1, y1] = center(a)
                      const [x2, y2] = center(b)
                      return <line key={`${a.id}-${b.id}`} x1={x1} y1={y1} x2={x2} y2={y2} className={w.edge} />
                    })}
                    {onMap.map((p) => {
                      const [x, y] = center(p)
                      const k = kindOf(p)
                      const wdt = k === 'city' ? 84 : 78
                      const hgt = k === 'city' ? 40 : 30
                      return (
                        <g
                          key={p.id}
                          className={w.node}
                          data-kind={k}
                          data-selected={p.id === selectedId || undefined}
                          transform={`translate(${x - wdt / 2},${y - hgt / 2})`}
                          onClick={() => select(p.id)}
                          role="button"
                          tabIndex={0}
                          aria-label={p.name}
                          onKeyDown={(e) => e.key === 'Enter' && select(p.id)}
                        >
                          <rect width={wdt} height={hgt} rx={k === 'route' ? 15 : k === 'city' ? 6 : 12} />
                          <text x={wdt / 2} y={hgt / 2 + 3.5} textAnchor="middle">
                            {p.name.length > 15 ? `${p.name.slice(0, 14)}…` : p.name}
                          </text>
                          {p.wild.length > 0 && <circle cx={wdt - 6} cy={6} r={3} className={w.dot} />}
                        </g>
                      )
                    })}
                  </svg>
                </div>
              )}
            </>
          )}

          {listed.length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>
                {currentMap ? 'Lieux absents des cartes' : 'Autres lieux'} ({listed.length})
              </h2>
              <div className={w.chips}>
                {listed.map((p) => (
                  <button key={p.id} className={w.chip} onClick={() => select(p.id)}>
                    {p.name}
                  </button>
                ))}
              </div>
            </>
          )}
          <p className={w.muted}>
            {currentMap
              ? 'Carte du jeu : zones repérées automatiquement à partir des cartes de localisation de Poképédia.'
              : 'Plan schématique construit à partir des liaisons entre lieux : les distances ne sont pas celles du jeu.'}
          </p>
          <WorldSource />
        </>
      )}

      {selected && <PlaceSheet key={selected.id} place={selected} byId={byId} onSelect={select} onClose={() => select(null)} />}
    </>
  )
}

type GameMapData = { file: string; w: number; h: number; region: string; pins?: boolean; zones: { id: string; box: number[]; minor?: boolean }[] }
type GameMaps = { maps: GameMapData[] }

/** Nom d'une carte : région, numérotée si plusieurs cartes portent le même nom (îles d'Alola…). */
function mapLabel(maps: GameMapData[], i: number) {
  const name = maps[i].region || 'Carte'
  const same = maps.filter((m) => (m.region || 'Carte') === name)
  return same.length > 1 ? `${name} ${same.indexOf(maps[i]) + 1}` : name
}

/** Carte du jeu (image d'origine en pixels nets) avec zones touchables par-dessus. */
function GameMap({
  map,
  byId,
  selectedId,
  onSelect,
}: {
  map: GameMapData
  byId: Map<string, Place>
  selectedId: string | null
  onSelect: (id: string) => void
}) {
  const [zoom, setZoom] = useState(1)
  return (
    <>
      <div className={w.mapTools}>
        <span className={w.legend}>{map.zones.some((z) => z.minor) && zoom < 2 ? 'Zoomez pour voir les boutiques' : 'Touchez un lieu de la carte'}</span>
        <span className={w.zoom}>
          <button className="glass" onClick={() => setZoom((z) => Math.max(1, z - 0.5))} aria-label="Dézoomer">
            −
          </button>
          <button className="glass" onClick={() => setZoom((z) => Math.min(4, z + 0.5))} aria-label="Zoomer">
            +
          </button>
        </span>
      </div>
      <div className={`display ${w.gameMapScroll}`} data-noswipe>
        <div className={w.gameMap} style={{ width: `${zoom * 100}%`, aspectRatio: `${map.w} / ${map.h}` }}>
          <img src={`${import.meta.env.BASE_URL}img/maps/${map.file}`} alt={`Carte : ${map.region}`} draggable={false} />
          {map.zones
            // Boutiques et autres repères secondaires : seulement en zoomant (ou s'ils sont sélectionnés)
            .filter((z) => byId.has(z.id) && (!z.minor || zoom >= 2 || z.id === selectedId))
            .map((z, i) => (
              <button
                key={`${z.id}-${i}`}
                className={w.zone}
                data-pin={map.pins || undefined}
                data-minor={z.minor || undefined}
                data-selected={z.id === selectedId || undefined}
                style={{ left: `${z.box[0] * 100}%`, top: `${z.box[1] * 100}%`, width: `${z.box[2] * 100}%`, height: `${z.box[3] * 100}%` }}
                onClick={() => onSelect(z.id)}
                aria-label={byId.get(z.id)!.name}
              />
            ))}
        </div>
      </div>
    </>
  )
}

function PlaceSheet({ place, byId, onSelect, onClose }: { place: Place; byId: Map<string, Place>; onSelect: (id: string) => void; onClose: () => void }) {
  const { core } = useData()
  const navigate = useNavigate()
  const exits = DIRS.flatMap(([d, label]) => (place.exits?.[d] ?? []).map((id) => ({ id, label })))
  const inside = (place.inside ?? []).filter((id) => byId.has(id))
  const linkedFrom = [...byId.values()].filter((p) => p.inside?.includes(place.id))
  return (
    <Sheet title={place.name} onClose={onClose}>
      <p className={w.muted}>{[place.kind === 'ville' ? 'Ville' : place.kind === 'route' ? 'Route' : 'Lieu', place.region].filter(Boolean).join(' · ')}</p>

      {(exits.length > 0 || inside.length > 0 || linkedFrom.length > 0) && (
        <>
          <h3 className={w.sheetTitle}>Accès</h3>
          <div className={w.chips}>
            {exits.map((e) => (
              <button key={`${e.label}-${e.id}`} className={w.chip} onClick={() => onSelect(e.id)}>
                <small>{e.label}</small> {byId.get(e.id)?.name ?? e.id}
              </button>
            ))}
            {[...inside, ...linkedFrom.map((p) => p.id)].map((id) => (
              <button key={`in-${id}`} className={w.chip} onClick={() => onSelect(id)}>
                <small>Relié</small> {byId.get(id)?.name}
              </button>
            ))}
          </div>
        </>
      )}

      <h3 className={w.sheetTitle}>Pokémon sauvages</h3>
      {place.wild.length === 0 ? (
        <p className={w.muted}>Aucun Pokémon sauvage répertorié ici pour ce jeu.</p>
      ) : (
        place.wild.map((g, i) => (
          <div key={i} className={w.wildGroup}>
            {g.m && <span className="readout">{g.m}</span>}
            {g.list.map((e, k) => (
              <button key={k} className={w.wildRow} onClick={() => e.p && navigate(`/pokemon/${e.p}`)} disabled={!e.p}>
                <span className={w.memberImg}>{e.p ? <PokemonImage id={e.p} kind="thumb" /> : null}</span>
                <span className={w.wildName}>
                  {e.p && core ? e.n : e.n}
                  {e.v && <small> · {e.v}</small>}
                </span>
                <span className={w.wildLv}>{e.lv ? `N. ${e.lv}` : ''}</span>
                <span className={w.wildRate}>{rateLabel(e.r) ?? '—'}</span>
              </button>
            ))}
          </div>
        ))
      )}

      <h3 className={w.sheetTitle}>Objets</h3>
      {place.items.length === 0 ? (
        <p className={w.muted}>Aucun objet répertorié ici pour ce jeu.</p>
      ) : (
        <ul className={w.itemPlaces}>
          {place.items.map((it, i) => (
            <li key={i}>
              <button onClick={() => it.id !== null && navigate(`/index/objets/${it.id}`)} disabled={it.id === null}>
                <strong>{it.n}</strong>
                {it.q ? ` ×${it.q}` : ''}
                {it.k && <small> · {it.k}</small>}
                {it.how && <span>{it.how}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  )
}
