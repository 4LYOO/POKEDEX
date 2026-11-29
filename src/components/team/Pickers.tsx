import { useMemo, useState } from 'react'
import { moveCategory, moveInGame, type MoveData } from '../../data/fiche'
import type { Core, Names } from '../../data/schema'
import { TYPE_NAMES, typeKey } from '../../data/types'
import { normalize } from '../../lib/text'
import { TypeChip } from '../ui/TypeChip'
import { Sheet, sheetStyles as s } from '../ui/Sheet'
import { IconCheck } from '../icons'
import px from '../pokedex/pokedex.module.css'
import tm from './team.module.css'

const CATEGORY: Record<number, string> = { 1: 'Statut', 2: 'Physique', 3: 'Spéciale' }

/**
 * Choix d'une attaque : seulement celles du learnset dans le jeu de l'équipe,
 * avec recherche et filtres (type, catégorie, puissance).
 */
export function MoveSheet({
  core,
  learnable,
  moves,
  gameOrder,
  gen,
  taken,
  current,
  onPick,
  onClose,
}: {
  core: Core
  learnable: Set<number>
  moves: MoveData[]
  gameOrder: number
  gen: number
  taken: (number | null)[]
  current: number | null
  onPick: (id: number | null) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const [type, setType] = useState<number | null>(null)
  const [cat, setCat] = useState<number | null>(null)
  const [minPower, setMinPower] = useState(0)
  const [close, setClose] = useState(0)
  const vgOrder = useMemo(() => new Map(core.games.map((g) => [g.id, g.order])), [core])

  const list = useMemo(() => {
    const n = normalize(q)
    return moves
      .filter((m) => learnable.has(m.id))
      .map((m) => {
        const mv = moveInGame(m, gameOrder, vgOrder)
        return { ...mv, c: moveCategory(mv, gen) }
      })
      .filter((m) => (!n || normalize(m.n.fr).includes(n) || normalize(m.n.en).includes(n)) && (type === null || m.t === type) && (cat === null || m.c === cat) && (m.p ?? 0) >= minPower)
      .sort((a, b) => a.n.fr.localeCompare(b.n.fr, 'fr'))
  }, [moves, learnable, q, type, cat, minPower, gameOrder, gen, vgOrder])
  const types = [...new Set(moves.filter((m) => learnable.has(m.id)).map((m) => m.t))].sort((a, b) => a - b)

  return (
    <Sheet
      title="Attaque"
      onClose={onClose}
      closeSignal={close}
      header={
        <div className={tm.pickerHead}>
          <input className={s.input} placeholder="Rechercher une attaque" value={q} onChange={(e) => setQ(e.target.value)} autoCorrect="off" spellCheck={false} />
          <div className={tm.filterRow}>
            <select className={tm.miniSelect} value={type ?? ''} onChange={(e) => setType(e.target.value ? Number(e.target.value) : null)} aria-label="Type">
              <option value="">Tous les types</option>
              {types.map((t) => (
                <option key={t} value={t}>
                  {TYPE_NAMES[typeKey(t)]?.fr}
                </option>
              ))}
            </select>
            <select className={tm.miniSelect} value={cat ?? ''} onChange={(e) => setCat(e.target.value ? Number(e.target.value) : null)} aria-label="Catégorie">
              <option value="">Toutes catégories</option>
              <option value="2">Physique</option>
              <option value="3">Spéciale</option>
              <option value="1">Statut</option>
            </select>
            <select className={tm.miniSelect} value={minPower} onChange={(e) => setMinPower(Number(e.target.value))} aria-label="Puissance minimale">
              <option value="0">Toute puissance</option>
              <option value="60">Puiss. ≥ 60</option>
              <option value="80">Puiss. ≥ 80</option>
              <option value="100">Puiss. ≥ 100</option>
            </select>
          </div>
          <span className={tm.hint}>{list.length} attaques apprises dans ce jeu</span>
        </div>
      }
    >
      <div className={s.group}>
        {current !== null && (
          <button
            className={s.row}
            onClick={() => {
              onPick(null)
              setClose((n) => n + 1)
            }}
          >
            <span className={tm.danger}>Retirer l'attaque</span>
          </button>
        )}
        {list.map((m) => {
          const used = taken.includes(m.id) && m.id !== current
          return (
            <button
              key={m.id}
              className={s.row}
              data-active={m.id === current || undefined}
              disabled={used}
              onClick={() => {
                onPick(m.id)
                setClose((n) => n + 1)
              }}
            >
              <span className={s.rowMain}>
                <span>
                  {m.n.fr} {m.n.en !== m.n.fr && <span className="en">{m.n.en}</span>}
                </span>
                <span className={s.rowMeta}>
                  {CATEGORY[m.c ?? 0] ?? '—'} · Puiss. {m.p ?? '—'} · Préc. {m.a ?? '—'} · PP {m.pp ?? '—'}
                  {used && ' · déjà choisie'}
                </span>
              </span>
              <TypeChip type={typeKey(m.t)} size="sm" />
            </button>
          )
        })}
      </div>
    </Sheet>
  )
}

export type ItemData = { id: number; n: Names; hold?: boolean; gens?: number[]; d?: string; cat?: string }

/** Choix d'un objet tenu, parmi ceux disponibles dans la génération du jeu. */
export function ItemSheet({
  items,
  gen,
  current,
  usedElsewhere,
  clause,
  onPick,
  onClose,
}: {
  items: ItemData[]
  gen: number | null
  current: number | null
  usedElsewhere: Set<number>
  clause: boolean
  onPick: (id: number | null) => void
  onClose: () => void
}) {
  const [q, setQ] = useState('')
  const [close, setClose] = useState(0)
  const list = useMemo(() => {
    const n = normalize(q)
    return items
      .filter((i) => i.hold && (gen === null || !i.gens || i.gens.includes(gen) || i.gens.some((g) => g <= gen)))
      .filter((i) => !n || normalize(i.n.fr).includes(n) || normalize(i.n.en).includes(n))
      .sort((a, b) => a.n.fr.localeCompare(b.n.fr, 'fr'))
  }, [items, q, gen])
  const pick = (id: number | null) => {
    onPick(id)
    setClose((x) => x + 1)
  }
  return (
    <Sheet
      title="Objet tenu"
      onClose={onClose}
      closeSignal={close}
      header={<input className={s.input} placeholder="Rechercher un objet" value={q} onChange={(e) => setQ(e.target.value)} autoCorrect="off" spellCheck={false} />}
    >
      <div className={s.group}>
        <button className={s.row} data-active={current === null || undefined} onClick={() => pick(null)}>
          <span>Aucun objet</span>
          {current === null && <IconCheck className={s.check} />}
        </button>
        {list.map((i) => {
          const blocked = clause && usedElsewhere.has(i.id)
          return (
            <button key={i.id} className={s.row} data-active={i.id === current || undefined} disabled={blocked} onClick={() => pick(i.id)}>
              <span className={s.rowMain}>
                <span>
                  {i.n.fr} {i.n.en !== i.n.fr && <span className="en">{i.n.en}</span>}
                </span>
                <span className={`${s.rowMeta} ${tm.clamp}`}>{blocked ? 'Déjà tenu par un autre membre (clause d’objet)' : (i.d ?? '')}</span>
              </span>
              {i.id === current && <IconCheck className={s.check} />}
            </button>
          )
        })}
      </div>
      <p className={px.note}>Disponibilité par génération (PokéAPI) : certains objets peuvent ne pas exister dans ce jeu précis.</p>
    </Sheet>
  )
}
