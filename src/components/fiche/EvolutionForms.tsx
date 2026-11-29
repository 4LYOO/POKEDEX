import { useNavigate } from 'react-router-dom'
import { describeEvolution, evolutionTree, type EvoDetail, type EvoNode } from '../../data/fiche'
import type { GameContext } from '../../data/games'
import { useDataFile } from '../../data/hooks'
import { statsInGen, typesInGen } from '../../data/logic'
import { formImageUrl, useListSprite, useMedia } from '../../data/media'
import type { Core, Names, Pokemon, Species } from '../../data/schema'
import { typeKey } from '../../data/types'
import { STAT_SHORT } from '../../data/labels'
import { PokemonImage, PokemonVisual } from '../pokedex/PokemonImage'
import { TypeChip } from '../ui/TypeChip'
import { Missing } from './Sections'
import styles from '../../pages/fiche.module.css'

type Props = { core: Core; p: Pokemon; s: Species; ctx: GameContext; shiny: boolean }
type Named = { id: number; n: Names }
type Locations = { locations: Record<number, { n: Names }> }

// ---------------------------------------------------------------- Évolutions

export function EvolutionSection({ core, s, ctx }: Props) {
  const navigate = useNavigate()
  const items = useDataFile<Named[]>('items.json')
  const moves = useDataFile<Named[]>('moves.json')
  const locations = useDataFile<Locations>('locations.json')
  const spriteOf = useListSprite()
  const tree = evolutionTree(core, s.id)
  if (!tree) return <Missing>Pas de données d’évolution.</Missing>
  if (!tree.children.length) return <Missing>Ce Pokémon n’évolue pas.</Missing>

  const byId = <T extends Named>(list: T[] | null | undefined) => new Map((list ?? []).map((x) => [x.id, x.n.fr]))
  const itemNames = byId(items)
  const moveNames = byId(moves)
  const triggers = core.labels.evolutionTriggers as Record<number, Names>
  const lookups = {
    item: (id: number) => itemNames.get(id),
    move: (id: number) => moveNames.get(id),
    location: (id: number) => locations?.locations[id]?.n.fr,
    type: (id: number) => core.types.find((t) => t.id === id)?.n.fr,
    species: (id: number) => core.species.find((x) => x.id === id)?.n.fr,
    trigger: (id: number) => triggers?.[id]?.fr,
  }
  const vgOrder = new Map(core.games.map((g) => [g.id, g.order]))

  /** Conditions d'une espèce : celles du jeu choisi si précisées, sinon toutes (sans doublon). */
  const conditions = (speciesId: number) => {
    const all = (core.evolutions[speciesId] ?? []) as EvoDetail[]
    const forGame = ctx.game ? all.filter((d) => !d.vg || ctx.games.some((g) => g.id === d.vg) || (vgOrder.get(d.vg as number) ?? 0) <= ctx.maxOrder) : all
    const list = forGame.length ? forGame : all
    return [...new Set(list.map((d) => describeEvolution(d, lookups)).filter(Boolean))]
  }

  const goTo = (sp: Species) => navigate(`/pokemon/${sp.v[0]}`, { replace: true })

  const renderNode = (node: EvoNode) => (
    <div key={node.s.id} className={styles.evoBranch}>
      <button className={styles.evoNode} data-current={node.s.id === s.id || undefined} onClick={() => goTo(node.s)}>
        <span className={`display ${styles.evoImg}`}>
          <PokemonVisual id={node.s.v[0]} kind="art" sprite={spriteOf(node.s.v[0])} className={styles.evoArt} spriteClassName={styles.evoSprite} />
        </span>
        <span className={styles.evoName}>{node.s.n.fr}</span>
      </button>
      {node.children.length > 0 && (
        <div className={styles.evoChildren} data-branching={node.children.length > 1 || undefined}>
          {node.children.map((child) => (
            <div key={child.s.id} className={styles.evoStep}>
              <div className={styles.evoArrow}>
                <span aria-hidden>↓</span>
                <span className={styles.evoCond}>{conditions(child.s.id).join(' — ou — ') || 'Condition inconnue'}</span>
              </div>
              {renderNode(child)}
            </div>
          ))}
        </div>
      )}
    </div>
  )

  return (
    <div className={styles.evolution}>
      {renderNode(tree)}
    </div>
  )
}

// ---------------------------------------------------------------- Formes

export function FormsSection({ core, p, s, ctx, shiny }: Props) {
  const navigate = useNavigate()
  const media = useMedia()
  const varieties = s.v.map((id) => core.pokemon.find((x) => x.id === id)!).filter(Boolean)
  const base = varieties.find((v) => v.def) ?? varieties[0]
  const baseStats = statsInGen(base, ctx.gen)
  const cosmetic = core.forms.filter((f) => varieties.some((v) => v.id === f.p) && !f.def)

  if (varieties.length === 1 && cosmetic.length === 0) return <Missing>Ce Pokémon n’a pas d’autre forme.</Missing>

  return (
    <>
      <div className={styles.formGrid}>
        {varieties.map((v) => {
          const types = typesInGen(v, ctx.gen)
          const stats = statsInGen(v, ctx.gen)
          const diffs = stats.map((x, i) => (x !== baseStats[i] ? `${STAT_SHORT[i]} ${x - baseStats[i] > 0 ? '+' : ''}${x - baseStats[i]}` : null)).filter(Boolean)
          const name = v.def ? s.n.fr : (v.n?.fr ?? s.n.fr)
          return (
            <button
              key={v.id}
              className={styles.formCard}
              data-current={v.id === p.id || undefined}
              onClick={() => navigate(`/pokemon/${v.id}`, { replace: true })}
            >
              <span className={`display ${styles.formImg}`}>
                <PokemonImage id={v.id} kind={shiny ? 'shiny' : 'art'} className={styles.evoArt} />
              </span>
              <span className={styles.formName}>{name}</span>
              <span className={styles.chipList}>
                {types.map((t) => (
                  <TypeChip key={t} type={typeKey(t)} size="sm" />
                ))}
              </span>
              <span className={styles.meta}>
                Total {stats.reduce((a, b) => a + b, 0)}
                {!v.def && diffs.length > 0 && ` · ${diffs.join(', ')}`}
              </span>
            </button>
          )
        })}
      </div>

      {cosmetic.length > 0 && (
        <>
          <h3 className={styles.subTitle}>Variantes d’apparence</h3>
          <div className={styles.cosmeticGrid}>
            {cosmetic.map((f) => {
              const has = shiny ? media?.formsShiny.includes(f.id) : media?.forms.includes(f.id)
              return (
                <div key={f.id} className={styles.cosmetic}>
                  <span className={`display ${styles.cosmeticImg}`}>
                    {has ? <img src={formImageUrl(f.id, !!shiny)} alt="" loading="lazy" /> : <span className={styles.meta}>—</span>}
                  </span>
                  <span className={styles.meta}>{f.n?.fr ?? f.fk}</span>
                  {f.battle && <span className="readout">En combat</span>}
                </div>
              )
            })}
          </div>
        </>
      )}
    </>
  )
}
