import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useGameContext } from '../data/hooks'
import { pad, STAT_LABELS } from '../data/labels'
import { statsInGen, typesInGen } from '../data/logic'
import { useData } from '../data/store'
import { typeKey } from '../data/types'
import { useSettings } from '../state/settings'
import { BallLoader } from '../components/BallLoader'
import { PokemonImage } from '../components/pokedex/PokemonImage'
import { TypeChip } from '../components/ui/TypeChip'
import { IconBack, IconHeart, IconSparkle } from '../components/icons'
import styles from './fiche.module.css'

const SECTIONS = ['Infos', 'Stats', 'Défense', 'Talents', 'Évolutions', 'Attaques', 'Lieux', 'Formes'] as const
const READY = new Set(['Infos', 'Stats', 'Talents'])

/** Fiche Pokémon (première version : en-tête, infos, stats, talents ; le reste à l'étape 4). */
export function PokemonPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { core } = useData()
  const ctx = useGameContext()
  const { settings } = useSettings()
  const [section, setSection] = useState<(typeof SECTIONS)[number]>('Stats')
  const [shiny, setShiny] = useState(false)

  if (!core || !ctx) return <BallLoader label="Chargement…" />
  const p = core.pokemon.find((x) => x.id === Number(id))
  if (!p) {
    return (
      <p>
        Pokémon introuvable. <button onClick={() => navigate('/pokedex')}>Retour au Pokédex</button>
      </p>
    )
  }
  const s = core.species.find((x) => x.id === p.sp)!
  const name = p.def ? s.n : (p.n ?? s.n)
  const formName = p.def && p.fn ? p.fn : null
  const types = typesInGen(p, ctx.gen)
  const stats = statsInGen(p, ctx.gen)
  const total = stats.reduce((a, b) => a + b, 0)
  const hidesAbilities = ctx.game ? ctx.gen <= 2 || ['lets-go-pikachu-lets-go-eevee', 'legends-arceus'].includes(ctx.game.key) : false

  const genderText =
    s.gender < 0 ? 'Asexué' : s.gender === 0 ? '100 % mâle' : s.gender === 8 ? '100 % femelle' : `${100 - s.gender * 12.5} % mâle, ${s.gender * 12.5} % femelle`

  return (
    <div className={styles.page} style={{ ['--t' as string]: `var(--type-${typeKey(types[0])})` }}>
      <div className={styles.tint} aria-hidden />

      <div className={styles.topBar}>
        <button className={`glass ${styles.round}`} onClick={() => navigate(-1)} aria-label="Retour">
          <IconBack />
        </button>
        <div className={styles.topActions}>
          <button
            className={`glass ${styles.round}`}
            aria-label={shiny ? 'Afficher la couleur normale' : 'Afficher en shiny'}
            aria-pressed={shiny}
            data-on={shiny || undefined}
            onClick={() => setShiny((v) => !v)}
          >
            <IconSparkle />
          </button>
          <button className={`glass ${styles.round}`} aria-label="Favori (étape 8)" disabled>
            <IconHeart />
          </button>
        </div>
      </div>

      <div className={styles.hero}>
        <div className={styles.bezel}>
          <span className={styles.bezelDots} aria-hidden>
            <i />
            <i />
          </span>
          <div className={styles.screen}>
            <span className={styles.screenGrid} aria-hidden />
            <span className={styles.screenScan} aria-hidden />
            <span className={`readout ${styles.screenTag}`}>
              <span className="led" data-color="green" aria-hidden />
              {shiny ? 'Shiny' : 'Analyse'}
            </span>
            <span className={`readout ${styles.screenNum}`}>N° {pad(s.id)}</span>
            <PokemonImage key={`${p.id}-${shiny}`} id={p.id} kind={shiny ? 'shiny' : 'art'} className={styles.artwork} alt={name.fr} eager />
          </div>
          <div className={styles.bezelBottom}>
            <button className={styles.cryButton} aria-label="Cri (étape 4)" disabled />
            <span className={styles.speaker} aria-hidden>
              <i />
              <i />
              <i />
              <i />
            </span>
          </div>
        </div>
      </div>

      <div className={styles.identity}>
        <h1>
          {name.fr}
          {settings.showEnglish && name.en !== name.fr && <span className="en"> {name.en}</span>}
        </h1>
        {formName && <span className={styles.category}>{formName.fr}</span>}
        {s.g && <span className={styles.category}>{s.g.fr}</span>}
        <div className={styles.types}>
          {types.map((t) => (
            <TypeChip key={t} type={typeKey(t)} />
          ))}
        </div>
      </div>

      <div className={styles.tabs} role="tablist">
        {SECTIONS.map((sec) => (
          <button key={sec} role="tab" aria-selected={sec === section} className={styles.tab} onClick={() => setSection(sec)}>
            {sec}
          </button>
        ))}
      </div>

      <section className={`glass hud ${styles.panel}`}>
        {section === 'Stats' && (
          <>
            {stats.map((v, i) => (
              <div key={i} className={styles.statRow}>
                <span className={styles.statLabel}>{STAT_LABELS[i]}</span>
                <span className={styles.statValue}>{v}</span>
                <span className={styles.bar}>
                  <span style={{ width: `${Math.min(100, (v / 200) * 100)}%`, ['--h' as string]: Math.min(120, v) }} />
                </span>
              </div>
            ))}
            <div className={`${styles.statRow} ${styles.total}`}>
              <span className={styles.statLabel}>Total</span>
              <span className={styles.statValue}>{total}</span>
              <span />
            </div>
          </>
        )}
        {section === 'Infos' && (
          <dl className={styles.facts}>
            <dt>Taille</dt>
            <dd>{p.h !== undefined ? `${(p.h / 10).toLocaleString('fr-FR')} m` : '—'}</dd>
            <dt>Poids</dt>
            <dd>{p.w !== undefined ? `${(p.w / 10).toLocaleString('fr-FR')} kg` : '—'}</dd>
            <dt>Sexe</dt>
            <dd>{genderText}</dd>
            <dt>Taux de capture</dt>
            <dd>{s.capture}</dd>
            <dt>Génération</dt>
            <dd>{s.gen}</dd>
          </dl>
        )}
        {section === 'Talents' &&
          (hidesAbilities ? (
            <p className={styles.soon}>Les talents n'existent pas dans {ctx.game?.n.fr}.</p>
          ) : (
            <ul className={styles.abilities}>
              {p.a.map(([aid, hidden]) => (
                <li key={aid}>
                  {core.abilityNames[aid]?.fr ?? '—'}
                  {hidden && <span className="readout"> Talent caché</span>}
                </li>
              ))}
            </ul>
          ))}
        {!READY.has(section) && <p className={styles.soon}>Section « {section} » : disponible à l'étape 4.</p>}
      </section>
    </div>
  )
}
