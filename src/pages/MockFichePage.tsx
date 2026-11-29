import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { MOCK_POKEMON, pad, STAT_LABELS } from '../data/mock'
import { typeColor } from '../data/types'
import { useSettings } from '../state/settings'
import { imageUrl } from '../data/store'
import { TypeChip } from '../components/ui/TypeChip'
import { IconBack, IconHeart, IconSparkle } from '../components/icons'
import styles from './fiche.module.css'

const SECTIONS = ['Infos', 'Stats', 'Défense', 'Talents', 'Évolutions', 'Attaques', 'Lieux', 'Formes']

export function MockFichePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { settings } = useSettings()
  const [section, setSection] = useState('Stats')
  const p = MOCK_POKEMON.find((m) => m.id === Number(id))

  if (!p) {
    return (
      <p>
        Pokémon introuvable. <button onClick={() => navigate('/pokedex')}>Retour</button>
      </p>
    )
  }

  const total = p.stats.reduce((a, b) => a + b, 0)

  return (
    <div className={styles.page} style={{ ['--t' as string]: typeColor(p.types[0]) }}>
      <div className={styles.tint} aria-hidden />

      <div className={styles.topBar}>
        <button className={`glass ${styles.round}`} onClick={() => navigate(-1)} aria-label="Retour">
          <IconBack />
        </button>
        <div className={styles.topActions}>
          <button className={`glass ${styles.round}`} aria-label="Shiny" disabled>
            <IconSparkle />
          </button>
          <button className={`glass ${styles.round}`} aria-label="Favori" disabled>
            <IconHeart />
          </button>
        </div>
      </div>

      {/* Écran façon Pokédex : cadre, deux voyants, bouton rouge (cri), grille de haut-parleur */}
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
              Analyse
            </span>
            <span className={`readout ${styles.screenNum}`}>N° {pad(p.id)}</span>
            <img className={styles.artwork} src={imageUrl('art', p.id)} alt={p.fr} decoding="async" />
          </div>
          <div className={styles.bezelBottom}>
            <button className={styles.cryButton} aria-label="Écouter le cri" disabled />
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
          {p.fr}
          {settings.showEnglish && p.en !== p.fr && <span className="en"> {p.en}</span>}
        </h1>
        <span className={styles.category}>{p.category}</span>
        <div className={styles.types}>
          {p.types.map((t) => (
            <TypeChip key={t} type={t} />
          ))}
        </div>
      </div>

      <div className={styles.tabs} role="tablist">
        {SECTIONS.map((s) => (
          <button key={s} role="tab" aria-selected={s === section} className={styles.tab} onClick={() => setSection(s)}>
            {s}
          </button>
        ))}
      </div>

      <section className={`glass hud ${styles.panel}`}>
        {section === 'Stats' ? (
          <>
            {p.stats.map((v, i) => (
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
        ) : (
          <p className={styles.soon}>Section « {section} » : disponible à l'étape 4.</p>
        )}
      </section>
    </div>
  )
}
