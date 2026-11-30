import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { attackGroups, defenseGroups } from '../data/fiche'
import { useGameContext } from '../data/hooks'
import { chartForGen } from '../data/logic'
import { useData } from '../data/store'
import { TYPE_NAMES, typeKey } from '../data/types'
import { useListState } from '../state/listState'
import { DEFAULT_FILTERS } from '../data/filter'
import { useBallTransition } from '../components/BallTransition'
import { BallLoader } from '../components/BallLoader'
import { PageTitle } from '../components/ui/PageTitle'
import { IconBack } from '../components/icons'
import { TypeChip } from '../components/ui/TypeChip'
import { TypeMatrix } from '../components/types/TypeMatrix'
import { TypePicker } from '../components/types/TypePicker'
import styles from './pages.module.css'
import px from '../components/pokedex/pokedex.module.css'
import ty from '../components/types/types.module.css'

type View = 'table' | 'defense' | 'attack'
/** Générations de référence des trois tables (1, 2 à 5, 6 et plus). */
const ERAS = [
  { gen: 1, label: 'Gén. I' },
  { gen: 2, label: 'Gén. II–V' },
  { gen: 6, label: 'Gén. VI+' },
]
const eraOf = (gen: number) => (gen <= 1 ? 1 : gen <= 5 ? 2 : 6)

export function TypesPage() {
  const { core } = useData()
  const ctx = useGameContext()
  const navigate = useNavigate()
  const ballTransition = useBallTransition()
  const { setFilters } = useListState()
  const [view, setView] = useState<View>('table')
  const [era, setEra] = useState<number | null>(null)
  const [defense, setDefense] = useState<number[]>([])
  const [attack, setAttack] = useState<number[]>([])

  if (!core || !ctx) return <BallLoader label="Chargement…" />
  const gen = era ?? eraOf(ctx.gen)
  const chart = chartForGen(core, gen)
  const fromGame = era === null && ctx.game

  const showInPokedex = (types: number[]) => {
    setFilters({ ...DEFAULT_FILTERS, types, typeMode: types.length === 2 ? 'exact' : 'contains' })
    ballTransition(() => navigate('/pokedex'))
  }

  const chips = (list: number[]) => (
    <div className={ty.chips}>
      {list.map((t) => (
        <TypeChip key={t} type={typeKey(t)} size="sm" />
      ))}
    </div>
  )
  const row = (label: string, value: string, kind: 'good' | 'bad' | 'neutral', list: number[]) =>
    list.length ? (
      <div key={label} className={ty.resultRow}>
        <div className={ty.mult}>
          <span className="readout">{label}</span>
          <span className={ty.multValue} data-kind={kind}>
            {value}
          </span>
        </div>
        {chips(list)}
      </div>
    ) : null

  return (
    <>
      <button className={`glass ${styles.iconButton}`} onClick={() => navigate('/plus')} aria-label="Retour">
        <IconBack />
      </button>
      <PageTitle code="05.0">Types</PageTitle>

      <div className={styles.toolbar}>
        <div className={px.segment} role="radiogroup" aria-label="Génération" style={{ flex: 1, marginBottom: 0 }}>
          {ERAS.map((e) => (
            <button key={e.gen} role="radio" aria-checked={gen === e.gen} onClick={() => setEra(e.gen)}>
              {e.label}
            </button>
          ))}
        </div>
      </div>
      <p className={ty.hint} style={{ margin: '0 0 var(--s-4)' }}>
        {fromGame ? `Table de ${ctx.game!.n.fr}.` : era === null ? 'Table actuelle.' : 'Table choisie manuellement.'}
        {era !== null && (
          <>
            {' '}
            <button className={px.resetLink} onClick={() => setEra(null)}>
              Revenir au jeu sélectionné
            </button>
          </>
        )}
      </p>

      <div className={px.segment} role="tablist" aria-label="Vue">
        {(
          [
            ['table', 'Table'],
            ['defense', 'Défense'],
            ['attack', 'Attaque'],
          ] as const
        ).map(([v, label]) => (
          <button key={v} role="tab" aria-checked={view === v} onClick={() => setView(v)}>
            {label}
          </button>
        ))}
      </div>

      <section className={`glass hud ${styles.group}`} style={{ padding: 'var(--s-4)' }}>
        {view === 'table' && (
          <>
            <TypeMatrix
              chart={chart}
              onAttack={(t) => {
                setAttack([t])
                setView('attack')
              }}
              onDefense={(t) => {
                setDefense([t])
                setView('defense')
              }}
            />
            <div className={ty.legend}>
              <span>
                <i style={{ background: 'rgba(60,190,95,.85)' }} /> Super efficace ×2
              </span>
              <span>
                <i style={{ background: 'rgba(220,70,90,.75)' }} /> Peu efficace ×½
              </span>
              <span>
                <i style={{ background: '#2a2a30', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,.25)' }} /> Sans effet ×0
              </span>
            </div>
            <p className={ty.hint}>Lignes : type de l’attaque. Colonnes : type du Pokémon qui la subit. Touchez un en-tête pour l’analyser.</p>
          </>
        )}

        {view === 'defense' && (
          <>
            <p className={ty.hint} style={{ marginTop: 0, marginBottom: 'var(--s-3)' }}>
              Choisissez un ou deux types défensifs.
            </p>
            <TypePicker types={chart.types} selected={defense.filter((t) => chart.types.includes(t))} max={2} onChange={setDefense} />
            {defense.length > 0 &&
              (() => {
                const g = defenseGroups(core, defense, gen)
                return (
                  <div className={ty.result}>
                    {row('Très vulnérable', '×4', 'bad', g.x4)}
                    {row('Vulnérable', '×2', 'bad', g.x2)}
                    {row('Neutre', '×1', 'neutral', g.x1)}
                    {row('Résiste', '×½', 'good', g.x05)}
                    {row('Résiste fortement', '×¼', 'good', g.x025)}
                    {row('Immunisé', '×0', 'good', g.x0)}
                    <button className={ty.linkButton} onClick={() => showInPokedex(defense)}>
                      Voir les Pokémon {defense.map((t) => TYPE_NAMES[typeKey(t)].fr).join(' / ')}
                    </button>
                  </div>
                )
              })()}
          </>
        )}

        {view === 'attack' && (
          <>
            <p className={ty.hint} style={{ marginTop: 0, marginBottom: 'var(--s-3)' }}>
              Choisissez un type d’attaque.
            </p>
            <TypePicker types={chart.types} selected={attack.filter((t) => chart.types.includes(t))} max={1} onChange={setAttack} />
            {attack.length > 0 &&
              (() => {
                const g = attackGroups(core, attack[0], gen)
                return (
                  <div className={ty.result}>
                    {row('Super efficace', '×2', 'good', g.x2)}
                    {row('Efficacité normale', '×1', 'neutral', g.x1)}
                    {row('Peu efficace', '×½', 'bad', g.x05)}
                    {row('Sans effet', '×0', 'bad', g.x0)}
                  </div>
                )
              })()}
          </>
        )}
      </section>

      <h2 className={styles.sectionTitle}>Explorer un type</h2>
      <div className={ty.exploreGrid}>
        {chart.types.map((t) => {
          const key = typeKey(t)
          return (
            <button key={t} className={ty.typeTile} style={{ ['--t' as string]: `var(--type-${key})` }} onClick={() => navigate(`/types/${key}`)}>
              {TYPE_NAMES[key].fr}
            </button>
          )
        })}
      </div>
    </>
  )
}
