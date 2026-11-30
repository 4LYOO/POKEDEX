import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type CaptureStatus } from '../db/db'
import { dlcOf, findGame, genLabel, mainGamesByGen } from '../data/games'
import { pad } from '../data/labels'
import type { Core, GameData } from '../data/schema'
import { useData } from '../data/store'
import { useListSprite } from '../data/media'
import { CAPTURE_LABELS, nextStatus, setCapture, useCaptures } from '../state/personal'
import { useSettings } from '../state/settings'
import { useLongPress } from '../hooks/useLongPress'
import { BallLoader } from '../components/BallLoader'
import { CaptureBadge } from '../components/pokedex/CaptureBadge'
import { PokemonImage } from '../components/pokedex/PokemonImage'
import { PageTitle } from '../components/ui/PageTitle'
import { IconBack, IconChevronRight } from '../components/icons'
import styles from './pages.module.css'
import tr from './tracker.module.css'

/** Pokédex suivis pour un jeu : les siens et ceux de ses DLC. */
function trackedDexes(core: Core, game: GameData) {
  const ids = [...(game.dexes ?? []), ...dlcOf(core, game.key).flatMap((d) => d.dexes ?? [])]
  return [...new Set(ids)].map((id) => core.pokedexes.find((d) => d.id === id)!).filter((d) => d?.e?.length)
}

const isCaught = (s: CaptureStatus | undefined) => s === 'caught' || s === 'shiny'

function Progress({ done, total, seen }: { done: number; total: number; seen?: number }) {
  const pct = total ? (done / total) * 100 : 0
  return (
    <div className={tr.progress}>
      <div className={tr.bar}>
        {seen !== undefined && <span className={tr.seen} style={{ width: `${total ? ((done + seen) / total) * 100 : 0}%` }} />}
        <span className={tr.done} style={{ width: `${pct}%` }} />
      </div>
      <span className={tr.count}>
        {done} / {total}
      </span>
    </div>
  )
}

// ---------------------------------------------------------------- Vue d'ensemble

export function TrackerPage() {
  const { core } = useData()
  const { settings } = useSettings()
  const navigate = useNavigate()
  const all = useCaptures(null)
  // Statuts par jeu : on relit tout une fois (la table est petite)
  const byGame = useCaptureCounts()

  if (!core || !all || !byGame) return <BallLoader label="Chargement du suivi…" />
  const selected = findGame(core, settings.gameId)

  const card = (g: GameData) => {
    const species = new Set(trackedDexes(core, g).flatMap((d) => d.e!.map(([sp]) => sp)))
    const st = byGame.get(g.key) ?? new Map()
    const done = [...species].filter((sp) => isCaught(st.get(sp))).length
    const seen = [...species].filter((sp) => st.get(sp) === 'seen').length
    return (
      <button key={g.key} className={`glass hud ${tr.gameCard}`} data-current={g.key === selected?.key || undefined} onClick={() => navigate(`/suivi/${g.key}`)}>
        <span className={tr.gameHead}>
          <span className={tr.gameName}>{g.n.fr}</span>
          <IconChevronRight />
        </span>
        <Progress done={done} total={species.size} seen={seen} />
      </button>
    )
  }

  return (
    <>
      <PageTitle code="03">Suivi</PageTitle>
      <p className={styles.subtitle}>Vus, capturés et shiny, jeu par jeu. Touchez un jeu pour noter vos captures.</p>
      {selected && !selected.spinOff && (
        <>
          <h2 className={styles.sectionTitle}>Jeu sélectionné</h2>
          <div className={tr.gameList}>{card(selected)}</div>
        </>
      )}
      {mainGamesByGen(core).map(([gen, games]) => (
        <section key={gen}>
          <h2 className={styles.sectionTitle}>{genLabel(gen)}</h2>
          <div className={tr.gameList}>{games.map(card)}</div>
        </section>
      ))}
    </>
  )
}


/** Statuts de capture de tous les jeux : jeu → (espèce → statut). */
function useCaptureCounts() {
  return useLiveQuery(async () => {
    const map = new Map<string, Map<number, CaptureStatus>>()
    for (const r of await db.captures.toArray()) {
      if (!map.has(r.gameKey)) map.set(r.gameKey, new Map())
      map.get(r.gameKey)!.set(r.speciesId, r.status)
    }
    return map
  }, [])
}

// ---------------------------------------------------------------- Un jeu

type Show = 'all' | 'missing' | 'seen' | 'caught' | 'shiny'

export function TrackerGamePage() {
  const { game: gameKey } = useParams()
  const { core } = useData()
  const navigate = useNavigate()
  const captures = useCaptures(gameKey ?? null)
  const spriteOf = useListSprite()
  const [dexId, setDexId] = useState<number | null>(null)
  const [show, setShow] = useState<Show>('all')

  const game = core ? findGame(core, gameKey ?? '') : undefined
  const dexes = useMemo(() => (core && game ? trackedDexes(core, game) : []), [core, game])

  if (!core || !captures) return <BallLoader label="Chargement…" />
  if (!game) return <p>Jeu inconnu.</p>
  const dex = dexes.find((d) => d.id === dexId) ?? dexes[0]
  if (!dex) return <p className={styles.subtitle}>Aucun Pokédex régional pour ce jeu.</p>

  const species = new Map(core.species.map((s) => [s.id, s]))
  const entries = dex.e!.filter(([sp]) => {
    const st = captures.get(sp)
    return show === 'all' ? true : show === 'missing' ? !isCaught(st) : show === 'caught' ? isCaught(st) : st === show
  })

  return (
    <>
      <button className={`glass ${styles.iconButton}`} onClick={() => navigate('/suivi')} aria-label="Retour au suivi" style={{ marginBottom: 'var(--s-3)' }}>
        <IconBack />
      </button>
      <span className="readout">
        <span className="led" data-color="blue" aria-hidden />
        Suivi de capture
      </span>
      <h1 className={styles.title} style={{ marginTop: 4 }}>
        {game.n.fr}
      </h1>

      <div className={`glass hud ${tr.summary}`}>
        {dexes.map((d) => {
          const total = d.e!.length
          const done = d.e!.filter(([sp]) => isCaught(captures.get(sp))).length
          const seen = d.e!.filter(([sp]) => captures.get(sp) === 'seen').length
          const shiny = d.e!.filter(([sp]) => captures.get(sp) === 'shiny').length
          return (
            <button key={d.id} className={tr.dexRow} data-active={d.id === dex.id || undefined} onClick={() => setDexId(d.id)}>
              <span className={tr.dexHead}>
                <span>Pokédex {d.n.fr}</span>
                <span className="readout">
                  {seen} vus · {shiny} shiny
                </span>
              </span>
              <Progress done={done} total={total} seen={seen} />
            </button>
          )
        })}
      </div>

      <div className={tr.filters} role="radiogroup" aria-label="Afficher">
        {(
          [
            ['all', 'Tous'],
            ['missing', 'Manquants'],
            ['seen', 'Vus'],
            ['caught', 'Capturés'],
            ['shiny', 'Shiny'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} role="radio" aria-checked={show === k} onClick={() => setShow(k)}>
            {label}
          </button>
        ))}
      </div>
      <p className={tr.hint}>Toucher : vu, puis capturé, puis shiny. Appui long : ouvrir la fiche.</p>

      {entries.length === 0 ? (
        <p className={styles.subtitle}>Aucun Pokémon dans cette catégorie.</p>
      ) : (
        <div className={tr.grid}>
          {entries.map(([sp, num]) => {
            const s = species.get(sp)
            if (!s) return null
            return (
              <Tile
                key={sp}
                id={s.v[0]}
                num={num}
                name={s.n.fr}
                status={captures.get(sp)}
                sprite={spriteOf(s.v[0])}
                onTap={() => setCapture(game.key, sp, nextStatus(captures.get(sp)))}
                onLong={() => navigate(`/pokemon/${s.v[0]}`)}
              />
            )
          })}
        </div>
      )}
    </>
  )
}

function Tile({
  id,
  num,
  name,
  status,
  sprite,
  onTap,
  onLong,
}: {
  id: number
  num: number
  name: string
  status: CaptureStatus | undefined
  sprite: { url: string; pixel: boolean } | null
  onTap: () => void
  onLong: () => void
}) {
  const long = useLongPress(onLong)
  return (
    <button
      className={tr.tile}
      data-status={status}
      onClick={() => !long.wasLong() && onTap()}
      {...long.handlers}
      aria-label={`${name} : ${status ? CAPTURE_LABELS[status] : 'non noté'}`}
    >
      <span className={tr.tileImg}>
        {sprite ? <img src={sprite.url} alt="" loading="lazy" data-pixel={sprite.pixel || undefined} /> : <PokemonImage id={id} kind="thumb" />}
      </span>
      <span className={tr.tileNum}>{pad(num, 3)}</span>
      <span className={tr.tileBadge}>
        <CaptureBadge status={status} size={16} />
      </span>
    </button>
  )
}
