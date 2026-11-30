import { useMemo, useState } from 'react'
import type { Filters, FormKind, Range, Stage, StatKey, Status } from '../../data/filter'
import type { GameContext } from '../../data/games'
import { useMovesIndex } from '../../data/hooks'
import { FORM_LABELS, REGION_ORDER, ROMAN, STAGE_LABELS, STAT_LABELS, STATUS_LABELS } from '../../data/labels'
import type { Core } from '../../data/schema'
import { normalize } from '../../lib/text'
import { TYPE_NAMES, typeKey, type TypeId } from '../../data/types'
import { Sheet, sheetStyles as s } from '../ui/Sheet'
import styles from './pokedex.module.css'

type Props = {
  core: Core
  ctx: GameContext
  filters: Filters
  setFilters: (patch: Partial<Filters>) => void
  reset: () => void
  count: number
  onClose: () => void
}

const toggle = <T,>(list: T[], v: T) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v])

export function FilterSheet({ core, ctx, filters: f, setFilters, reset, count, onClose }: Props) {
  const [closeSignal, setCloseSignal] = useState(0)
  const regionNames = core.labels.regions as Record<string, { fr: string }>
  const types = core.types.filter((t) => t.gen <= ctx.gen && t.key !== 'stellar')

  // Pokédex proposés : ceux du jeu, sinon les Pokédex principaux
  const dexes = ctx.game
    ? ctx.dexes.map((id) => core.pokedexes.find((d) => d.id === id)!).filter(Boolean)
    : core.pokedexes.filter((d) => d.main && d.e?.length && d.key !== 'national')

  const chip = (label: string, pressed: boolean, onClick: () => void, disabled = false) => (
    <button key={label} className={s.chip} aria-pressed={pressed} onClick={onClick} disabled={disabled}>
      {label}
    </button>
  )

  return (
    <Sheet
      title="Filtres"
      onClose={onClose}
      closeSignal={closeSignal}
      footer={
        <>
          <button className={s.secondary} onClick={reset}>
            Réinitialiser
          </button>
          <button className={s.primary} onClick={() => setCloseSignal((n) => n + 1)}>
            Afficher {count} Pokémon
          </button>
        </>
      }
    >
      <h3 className={s.title}>Pokédex régional</h3>
      <div className={s.chips}>
        {chip('Tous', f.dex === null, () => setFilters({ dex: null }))}
        {dexes.map((d) => chip(d.n.fr, f.dex === d.id, () => setFilters({ dex: f.dex === d.id ? null : d.id })))}
      </div>

      <h3 className={s.title}>Suivi et favoris</h3>
      <div className={s.chips}>
        {(
          [
            ['missing', 'Manquants'],
            ['seen', 'Vus'],
            ['caught', 'Capturés'],
            ['shiny', 'Shiny'],
          ] as const
        ).map(([k, label]) => chip(label, f.capture === k, () => setFilters({ capture: f.capture === k ? null : k })))}
        {chip('Favoris', f.favorites, () => setFilters({ favorites: !f.favorites }))}
      </div>
      {!ctx.game && <p className={styles.note}>Sans jeu sélectionné, le suivi compte les captures faites dans n’importe quel jeu.</p>}

      <h3 className={s.title}>Types</h3>
      <div className={styles.segment} role="radiogroup" aria-label="Mode de filtre des types">
        {(['contains', 'exact'] as const).map((m) => (
          <button key={m} role="radio" aria-checked={f.typeMode === m} onClick={() => setFilters({ typeMode: m })}>
            {m === 'contains' ? 'Contient' : 'Exactement'}
          </button>
        ))}
      </div>
      <div className={styles.typeGrid}>
        {types.map((t) => {
          const pressed = f.types.includes(t.id)
          return (
            <button
              key={t.id}
              className={styles.typeButton}
              aria-pressed={pressed}
              style={{ ['--t' as string]: `var(--type-${t.key})` }}
              onClick={() => {
                // Deux types au maximum : le plus ancien est remplacé
                const next = pressed ? f.types.filter((x) => x !== t.id) : [...f.types, t.id].slice(-2)
                setFilters({ types: next })
              }}
            >
              {TYPE_NAMES[t.key as TypeId]?.fr ?? t.n.fr}
            </button>
          )
        })}
      </div>

      <h3 className={s.title}>Région d'origine</h3>
      <div className={s.chips}>
        {REGION_ORDER.map((r) => chip(regionNames[r]?.fr ?? r, f.regions.includes(r), () => setFilters({ regions: toggle(f.regions, r) })))}
      </div>

      <h3 className={s.title}>Génération</h3>
      <div className={s.chips}>
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((g) => chip(ROMAN[g], f.gens.includes(g), () => setFilters({ gens: toggle(f.gens, g) })))}
      </div>

      <h3 className={s.title}>Talent</h3>
      <AbilityPicker core={core} value={f.ability} onChange={(ability) => setFilters({ ability })} />

      <h3 className={s.title}>Attaque apprise</h3>
      {ctx.game ? (
        <MovePicker value={f.move} onChange={(move) => setFilters({ move })} gameName={ctx.game.n.fr} />
      ) : (
        <p className={styles.note}>Choisissez un jeu en haut de l'écran pour filtrer par attaque apprise.</p>
      )}

      <h3 className={s.title}>Statistiques</h3>
      <div className={s.group}>
        {([0, 1, 2, 3, 4, 5, 'total'] as StatKey[]).map((k) => (
          <StatRange
            key={k}
            label={k === 'total' ? 'Total' : STAT_LABELS[k]}
            value={f.stats[k] ?? {}}
            onChange={(r) => setFilters({ stats: { ...f.stats, [k]: r } })}
          />
        ))}
      </div>

      <h3 className={s.title}>Statut</h3>
      <div className={s.chips}>
        {(Object.keys(STATUS_LABELS) as Status[]).map((st) =>
          chip(STATUS_LABELS[st], f.status.includes(st), () => setFilters({ status: toggle(f.status, st) })),
        )}
      </div>

      <h3 className={s.title}>Stade d'évolution</h3>
      <div className={s.chips}>
        {(Object.keys(STAGE_LABELS) as Stage[]).map((st) =>
          chip(STAGE_LABELS[st], f.stages.includes(st), () => setFilters({ stages: toggle(f.stages, st) })),
        )}
      </div>

      <h3 className={s.title}>Formes à inclure</h3>
      <div className={s.chips}>
        {(Object.keys(FORM_LABELS) as FormKind[]).map((k) =>
          chip(FORM_LABELS[k], f.forms[k], () => setFilters({ forms: { ...f.forms, [k]: !f.forms[k] } })),
        )}
      </div>
      {ctx.game && (
        <p className={styles.note}>
          Seules les formes disponibles dans {ctx.game.n.fr} sont proposées
          {!ctx.mega && ' (pas de Méga-Évolution dans ce jeu)'}.
        </p>
      )}
    </Sheet>
  )
}

/** Plage min / max d'une statistique. */
function StatRange({ label, value, onChange }: { label: string; value: Range; onChange: (r: Range) => void }) {
  const parse = (v: string) => (v === '' ? undefined : Math.max(0, Number(v)))
  return (
    <div className={`${s.row} ${styles.statRange}`}>
      <span>{label}</span>
      <span className={styles.rangeInputs}>
        <input
          className={styles.rangeInput}
          inputMode="numeric"
          placeholder="min"
          aria-label={`${label} minimum`}
          value={value.min ?? ''}
          onChange={(e) => onChange({ ...value, min: parse(e.target.value.replace(/\D/g, '')) })}
        />
        <span className={styles.rangeDash}>–</span>
        <input
          className={styles.rangeInput}
          inputMode="numeric"
          placeholder="max"
          aria-label={`${label} maximum`}
          value={value.max ?? ''}
          onChange={(e) => onChange({ ...value, max: parse(e.target.value.replace(/\D/g, '')) })}
        />
      </span>
    </div>
  )
}

type PickerItem = { id: number; fr: string; en: string; meta?: string }

/** Champ de recherche avec liste de suggestions (talents, attaques). */
function Picker({
  items,
  value,
  onChange,
  placeholder,
  loading,
}: {
  items: PickerItem[]
  value: number | null
  onChange: (id: number | null) => void
  placeholder: string
  loading?: boolean
}) {
  const [q, setQ] = useState('')
  const selected = items.find((i) => i.id === value)
  const results = useMemo(() => {
    const n = normalize(q)
    if (!n) return []
    return items.filter((i) => normalize(i.fr).includes(n) || normalize(i.en).includes(n)).slice(0, 8)
  }, [items, q])

  if (selected)
    return (
      <div className={s.chips}>
        <button className={s.chip} aria-pressed onClick={() => onChange(null)} aria-label={`Retirer ${selected.fr}`}>
          {selected.fr} <span className={styles.chipX}>×</span>
        </button>
      </div>
    )
  return (
    <div className={styles.picker}>
      <input className={s.input} placeholder={placeholder} value={q} onChange={(e) => setQ(e.target.value)} autoCorrect="off" spellCheck={false} />
      {loading && <p className={styles.note}>Chargement…</p>}
      {results.length > 0 && (
        <div className={s.group}>
          {results.map((i) => (
            <button
              key={i.id}
              className={s.row}
              onClick={() => {
                onChange(i.id)
                setQ('')
              }}
            >
              <span className={s.rowMain}>
                <span>{i.fr}</span>
                <span className={s.rowMeta}>
                  {i.en}
                  {i.meta ? ` · ${i.meta}` : ''}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

function AbilityPicker({ core, value, onChange }: { core: Core; value: number | null; onChange: (id: number | null) => void }) {
  const items = useMemo(
    () => Object.entries(core.abilityNames).map(([id, n]) => ({ id: Number(id), fr: n.fr, en: n.en })),
    [core],
  )
  return <Picker items={items} value={value} onChange={onChange} placeholder="Rechercher un talent" />
}

function MovePicker({ value, onChange, gameName }: { value: number | null; onChange: (id: number | null) => void; gameName: string }) {
  const moves = useMovesIndex(true)
  const items = useMemo(
    () => (moves ?? []).map((m) => ({ id: m.id, fr: m.n.fr, en: m.n.en, meta: TYPE_NAMES[typeKey(m.t)]?.fr })),
    [moves],
  )
  return (
    <>
      <Picker items={items} value={value} onChange={onChange} placeholder="Rechercher une attaque" loading={!moves} />
      <p className={styles.note}>Attaques apprises dans {gameName}.</p>
    </>
  )
}

