import { useMemo, useState } from 'react'
import { moveCategory, moveInGame, type MoveData } from '../../data/fiche'
import type { GameContext } from '../../data/games'
import { useDataFile, useLearnsets } from '../../data/hooks'
import type { Core, GameData, GameReport, Names, Pokemon, Species } from '../../data/schema'
import { typeKey } from '../../data/types'
import { TypeChip } from '../ui/TypeChip'
import { BallLoader } from '../BallLoader'
import { Missing } from './Sections'
import styles from '../../pages/fiche.module.css'

type Props = { core: Core; p: Pokemon; s: Species; ctx: GameContext }

/** Jeux principaux (hors DLC, hors versions japonaises), du plus récent au plus ancien. */
const mainGames = (core: Core) => core.games.filter((g) => !g.parent && !g.japanOnly && !g.spinOff).sort((a, b) => b.order - a.order)

/** Choix local d'un jeu quand « Tous les jeux » est sélectionné. */
function GamePicker({ games, value, onChange }: { games: GameData[]; value: string; onChange: (k: string) => void }) {
  return (
    <div className={styles.gamePicker}>
      <span className="readout">Jeu</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Jeu">
        {games.map((g) => (
          <option key={g.key} value={g.key}>
            {g.n.fr}
          </option>
        ))}
      </select>
    </div>
  )
}

/** Jeux où l'espèce figure dans un Pokédex régional (ou tous, à défaut). */
function gamesWithSpecies(core: Core, s: Species) {
  const dexes = new Set(Object.keys(s.dex ?? {}).map(Number))
  const list = mainGames(core).filter((g) => (g.dexes ?? []).some((d) => dexes.has(d)) || core.games.some((x) => x.parent === g.key && (x.dexes ?? []).some((d) => dexes.has(d))))
  return list.length ? list : mainGames(core)
}

// ---------------------------------------------------------------- Attaques

const TABS = [
  { key: 'level', label: 'Niveau', methods: [1] },
  { key: 'machine', label: 'CT / CS', methods: [4] },
  { key: 'egg', label: 'Reproduction', methods: [2] },
  { key: 'tutor', label: 'Tuteur', methods: [3] },
  { key: 'other', label: 'Autres', methods: [] as number[] },
] as const
const KNOWN = new Set([1, 2, 3, 4])
const CATEGORY: Record<number, string> = { 1: 'Statut', 2: 'Physique', 3: 'Spéciale' }

type SortCol = 'learn' | 'name' | 'type' | 'cat' | 'power' | 'acc' | 'pp'

export function MovesSection({ core, p, s, ctx }: Props) {
  const candidates = useMemo(() => gamesWithSpecies(core, s), [core, s])
  const [localGame, setLocalGame] = useState<string | null>(null)
  const gameKey = ctx.game ? null : (localGame ?? candidates[0]?.key)
  const game = ctx.game ?? core.games.find((g) => g.key === gameKey) ?? null
  const keys = ctx.game ? ctx.learnsetKeys : game ? [game.parent ?? game.key] : []
  const { data: learnsets, error } = useLearnsets(keys)
  const moves = useDataFile<MoveData[]>('moves.json')
  const [tab, setTab] = useState<(typeof TABS)[number]['key']>('level')
  const [sort, setSort] = useState<{ col: SortCol; dir: 1 | -1 }>({ col: 'learn', dir: 1 })
  const vgOrder = useMemo(() => new Map(core.games.map((g) => [g.id, g.order])), [core])

  const header = !ctx.game && game && <GamePicker games={candidates} value={game.key} onChange={setLocalGame} />
  if (!game) return <Missing>Aucun jeu disponible.</Missing>
  if (learnsets === null || moves === null) return (<>{header}<BallLoader size={32} /></>)
  if (error || moves === undefined) return (<>{header}<Missing>Attaques indisponibles (données non chargées).</Missing></>)

  // Entrées de la variété, sinon de la forme de base (Méga, formes de combat…)
  const base = core.pokemon.find((x) => x.sp === s.id && x.def)
  let usedBase = false
  let entries = learnsets.flatMap((ls) => ls.p[p.id] ?? [])
  if (!entries.length && base && base.id !== p.id) {
    entries = learnsets.flatMap((ls) => ls.p[base.id] ?? [])
    usedBase = entries.length > 0
  }
  if (!entries.length) return (<>{header}<Missing>{`Attaques non disponibles pour ce Pokémon dans ${game.n.fr}.`}</Missing></>)

  const machines = Object.assign({}, ...learnsets.map((ls) => ls.m)) as Record<number, string>
  const byId = new Map(moves.map((m) => [m.id, m]))
  const order = Math.max(...(ctx.game ? ctx.games : [game]).map((g) => g.order))
  const current = TABS.find((t) => t.key === tab)!
  const inTab = (method: number) => (current.key === 'other' ? !KNOWN.has(method) : (current.methods as readonly number[]).includes(method))
  const counts = Object.fromEntries(TABS.map((t) => [t.key, entries.filter(([, m]) => (t.key === 'other' ? !KNOWN.has(m) : (t.methods as readonly number[]).includes(m))).length]))

  // Une ligne par attaque et par niveau (doublons retirés)
  const seen = new Set<string>()
  const rows = entries
    .filter(([, method]) => inTab(method))
    .filter(([id, method, lvl]) => {
      const k = `${id}-${method}-${lvl ?? ''}`
      if (seen.has(k)) return false
      seen.add(k)
      return true
    })
    .map(([id, method, lvl]) => {
      const m = byId.get(id)
      if (!m) return null
      const mv = moveInGame(m, order, vgOrder)
      return { m: { ...mv, c: moveCategory(mv, game.gen) }, method, lvl: lvl ?? 0, tm: machines[id] }
    })
    .filter(Boolean) as { m: MoveData; method: number; lvl: number; tm?: string }[]

  const val: Record<SortCol, (r: (typeof rows)[number]) => number | string> = {
    learn: (r) => (current.key === 'machine' ? (r.tm ?? 'ZZ') : r.lvl),
    name: (r) => r.m.n.fr,
    type: (r) => r.m.t,
    cat: (r) => r.m.c ?? 0,
    power: (r) => r.m.p ?? -1,
    acc: (r) => r.m.a ?? 101,
    pp: (r) => r.m.pp ?? 0,
  }
  rows.sort((a, b) => {
    const x = val[sort.col](a)
    const y = val[sort.col](b)
    const c = typeof x === 'string' ? x.localeCompare(String(y), 'fr', { numeric: true }) : x - (y as number)
    return sort.dir * c || a.m.n.fr.localeCompare(b.m.n.fr, 'fr')
  })
  const th = (col: SortCol, label: string) => (
    <th>
      <button
        className={styles.sortHead}
        aria-sort={sort.col === col ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
        onClick={() => setSort({ col, dir: sort.col === col ? (-sort.dir as 1 | -1) : col === 'power' ? -1 : 1 })}
      >
        {label}
        {sort.col === col ? (sort.dir === 1 ? ' ↑' : ' ↓') : ''}
      </button>
    </th>
  )

  return (
    <>
      {header}
      <div className={styles.subTabs} role="tablist" data-noswipe>
        {TABS.filter((t) => counts[t.key] > 0 || t.key === 'level').map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)}>
            {t.label} <span className={styles.count}>{counts[t.key]}</span>
          </button>
        ))}
      </div>
      {usedBase && <p className={styles.note}>Attaques de la forme de base.</p>}
      {rows.length === 0 ? (
        <Missing>Aucune attaque dans cette catégorie.</Missing>
      ) : (
        <div className={styles.tableScroll} data-noswipe>
          <table className={`${styles.table} ${styles.movesTable}`}>
            <thead>
              <tr>
                {th('learn', current.key === 'level' ? 'Niv.' : current.key === 'machine' ? 'CT' : '')}
                {th('name', 'Attaque')}
                {th('type', 'Type')}
                {th('cat', 'Cat.')}
                {th('power', 'Puiss.')}
                {th('acc', 'Préc.')}
                {th('pp', 'PP')}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={`${r.m.id}-${r.lvl}-${i}`}>
                  <td className={styles.mono}>{current.key === 'level' ? (r.lvl || 'Évol.') : current.key === 'machine' ? (r.tm ?? '—') : ''}</td>
                  <td className={styles.moveName}>
                    {r.m.n.fr}
                    {r.m.n.en !== r.m.n.fr && <span className="en">{r.m.n.en}</span>}
                  </td>
                  <td>
                    <TypeChip type={typeKey(r.m.t)} size="sm" />
                  </td>
                  <td>
                    <span className={styles.cat} data-cat={r.m.c}>
                      {CATEGORY[r.m.c ?? 0] ?? '—'}
                    </span>
                  </td>
                  <td className={styles.mono}>{r.m.p ?? '—'}</td>
                  <td className={styles.mono}>{r.m.a ?? '—'}</td>
                  <td className={styles.mono}>{r.m.pp ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}

// ---------------------------------------------------------------- Lieux

type Encounters = Record<number, number[][]>
type LocationsFile = { areas: Record<number, { l: number; n?: Names }>; locations: Record<number, { n: Names }> }

export function LocationsSection({ core, p, s, ctx }: Props) {
  const report = useDataFile<GameReport[]>('report.json')
  const withData = useMemo(() => {
    const noData = new Set((report ?? []).filter((r) => r.noEncounters).map((r) => r.key))
    return gamesWithSpecies(core, s).filter((g) => !noData.has(g.key))
  }, [core, s, report])
  const [localGame, setLocalGame] = useState<string | null>(null)
  const game = ctx.game ?? core.games.find((g) => g.key === (localGame ?? withData[0]?.key)) ?? null
  const locations = useDataFile<LocationsFile>('locations.json')

  const header = !ctx.game && game && withData.length > 0 && <GamePicker games={withData} value={game.key} onChange={setLocalGame} />
  const gameReport = report?.find((r) => r.key === game?.key)
  if (!game) return <Missing>Aucun jeu disponible.</Missing>
  if (gameReport?.noEncounters)
    return <Missing>{`Lieux de capture non disponibles pour ${game.n.fr} (données manquantes dans PokéAPI).`}</Missing>

  // Jeux dont les versions partagent une table (Écarlate / Violet) : un seul bloc par jeu
  const gamesShown = ctx.game ? ctx.games : [game]
  const blocks = gamesShown.flatMap((g) => {
    const r = report?.find((x) => x.key === g.key)
    if (r?.encounterVersionsMerged && g.versions.length > 0)
      return [{ id: g.versions[0].id, file: `encounters/${g.versions[0].key}.json`, name: g.versions.map((v) => v.n.fr).join(' et ') }]
    return g.versions.map((v) => ({ id: v.id, file: `encounters/${v.key}.json`, name: v.n.fr }))
  })
  const fromGames = gamesShown.map((g) => report?.find((x) => x.key === g.key)).filter(Boolean) as GameReport[]

  return (
    <>
      {header}
      {fromGames.some((r) => r.encounterSource === 'pkhex') && (
        <p className={styles.missing}>
          Lieux tirés des tables de rencontre extraites des jeux (PKHeX) : les taux d’apparition ne sont pas connus
          {fromGames.some((r) => r.encounterVersionsMerged)
            ? '. Écarlate et Violet n’y sont pas distingués : certains Pokémon n’apparaissent que dans l’une des deux versions.'
            : '.'}
        </p>
      )}
      {blocks.map((b) => (
        <VersionEncounters key={b.id} file={b.file} versionName={b.name} p={p} core={core} locations={locations} />
      ))}
    </>
  )
}

function VersionEncounters({
  file,
  versionName,
  p,
  core,
  locations,
}: {
  file: string
  versionName: string
  p: Pokemon
  core: Core
  locations: LocationsFile | null | undefined
}) {
  const data = useDataFile<Encounters>(file)
  if (data === null || locations === null) return <BallLoader size={28} />
  const list = data?.[p.id] ?? []
  const methods = core.labels.encounterMethods as Record<number, Names>
  const conds = core.labels.encounterConditions as Record<number, Names>
  return (
    <div className={styles.versionBlock}>
      <h3 className={styles.subTitle}>{versionName}</h3>
      {list.length === 0 ? (
        <p className={styles.missing}>Aucun lieu de capture répertorié dans cette version.</p>
      ) : (
        <ul className={styles.encounters}>
          {list
            .slice()
            .sort((a, b) => b[4] - a[4] || a[2] - b[2])
            .map(([area, method, min, max, rarity, ...conditions], i) => {
              const a = locations?.areas[area]
              const loc = a ? locations?.locations[a.l]?.n.fr : undefined
              const areaName = a?.n?.fr && a.n.fr !== loc ? a.n.fr : null
              return (
                <li key={i}>
                  <div className={styles.encHead}>
                    <span>{areaName ?? loc ?? 'Lieu inconnu'}</span>
                    <span className={styles.mono}>{rarity ? `${rarity} %` : ''}</span>
                  </div>
                  <span className={styles.meta}>
                    {methods?.[method]?.fr ?? 'Méthode inconnue'} · Niv. {min === max ? min : `${min}–${max}`}
                    {conditions.length > 0 && ` · ${conditions.map((c) => conds?.[c]?.fr).filter(Boolean).join(', ')}`}
                  </span>
                </li>
              )
            })}
        </ul>
      )}
    </div>
  )
}
