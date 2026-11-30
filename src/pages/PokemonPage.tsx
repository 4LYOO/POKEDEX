import { useEffect, useRef, useState } from 'react'
import { varietyLabel } from '../data/varietyLabel'
import { useNavigate, useParams } from 'react-router-dom'
import { useGameContext } from '../data/hooks'
import { typesInGen } from '../data/logic'
import { useData } from '../data/store'
import { typeKey } from '../data/types'
import { useListState } from '../state/listState'
import { useSettings } from '../state/settings'
import { BallLoader } from '../components/BallLoader'
import { Hero } from '../components/fiche/Hero'
import { AbilitiesSection, DefenseSection, InfoSection, StatsSection } from '../components/fiche/Sections'
import { EvolutionSection, FormsSection } from '../components/fiche/EvolutionForms'
import { LocationsSection, MovesSection } from '../components/fiche/MovesLocations'
import { SpritesSection } from '../components/fiche/Sprites'
import { TypeChip } from '../components/ui/TypeChip'
import { IconBack, IconChevronRight, IconHeart, IconSparkle } from '../components/icons'
import { CAPTURE_LABELS, nextStatus, setCapture, toggleFavorite, useCaptures, useFavorites } from '../state/personal'
import { COMPARE_MAX, useCompare } from '../state/compare'
import { CaptureBadge } from '../components/pokedex/CaptureBadge'
import styles from './fiche.module.css'

const SECTIONS = ['Infos', 'Stats', 'Défense', 'Talents', 'Évolutions', 'Attaques', 'Lieux', 'Formes', 'Sprites'] as const
type Section = (typeof SECTIONS)[number]

const EDGE = 24 // px : zone du bord gauche pour le retour par glissement
const SWIPE = 70

/** Fiche Pokémon complète. */
export function PokemonPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { core } = useData()
  const ctx = useGameContext()
  const { settings } = useSettings()
  const { order } = useListState()
  const favorites = useFavorites('pokemon')
  const compare = useCompare()
  const capturesHere = useCaptures(ctx?.game?.key ?? '__none__')
  const [section, setSection] = useState<Section>('Infos')
  const [shiny, setShiny] = useState(settings.shinyAll)
  const [slide, setSlide] = useState<'left' | 'right' | null>(null)
  const touch = useRef<{ x: number; y: number; edge: boolean } | null>(null)

  const p = core?.pokemon.find((x) => x.id === Number(id))

  // Ordre de navigation : celui de la liste affichée, sinon l'ordre national
  const sequence =
    p && order.current.includes(p.id) ? order.current : (core?.species.map((sp) => sp.v[0]) ?? [])
  const index = p ? sequence.indexOf(p.id) : -1
  const prevId = index > 0 ? sequence[index - 1] : null
  const nextId = index >= 0 && index < sequence.length - 1 ? sequence[index + 1] : null

  const go = (target: number | null, dir: 'left' | 'right') => {
    if (target === null) return
    setSlide(dir)
    navigate(`/pokemon/${target}`, { replace: true })
    window.scrollTo(0, 0)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest('input, select, textarea')) return
      if (e.key === 'ArrowLeft') go(prevId, 'right')
      if (e.key === 'ArrowRight') go(nextId, 'left')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!core || !ctx) return <BallLoader label="Chargement…" />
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
  const varieties = s.v.map((vid) => core.pokemon.find((x) => x.id === vid)!).filter(Boolean)
  const props = { core, p, s, ctx }

  return (
    <div
      className={styles.page}
      style={{ ['--t' as string]: `var(--type-${typeKey(types[0])})` }}
      onTouchStart={(e) => {
        if ((e.target as HTMLElement).closest('[data-noswipe]')) return
        const t = e.touches[0]
        touch.current = { x: t.clientX, y: t.clientY, edge: t.clientX < EDGE }
      }}
      onTouchEnd={(e) => {
        const start = touch.current
        touch.current = null
        if (!start) return
        const t = e.changedTouches[0]
        const dx = t.clientX - start.x
        const dy = t.clientY - start.y
        if (Math.abs(dx) < SWIPE || Math.abs(dx) < Math.abs(dy) * 1.5) return
        if (start.edge && dx > 0) navigate(-1) // retour depuis le bord, comme sur iOS
        else if (dx < 0) go(nextId, 'left')
        else go(prevId, 'right')
      }}
    >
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
          <button
            className={`glass ${styles.round}`}
            aria-label={favorites?.has(p.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            aria-pressed={!!favorites?.has(p.id)}
            data-fav={favorites?.has(p.id) || undefined}
            onClick={() => toggleFavorite('pokemon', p.id)}
          >
            <IconHeart />
          </button>
        </div>
      </div>

      <div key={p.id} className={styles.slide} data-dir={slide ?? undefined} onAnimationEnd={() => setSlide(null)}>
        <Hero key={p.id} p={p} s={s} ctx={ctx} shiny={shiny} name={name.fr} />

        <div className={styles.identity}>
          <div className={styles.nav}>
            <button className={styles.navBtn} onClick={() => go(prevId, 'right')} disabled={prevId === null} aria-label="Pokémon précédent">
              <IconChevronRight style={{ transform: 'rotate(180deg)' }} />
            </button>
            <h1>
              {name.fr}
              {settings.showEnglish && name.en !== name.fr && <span className="en"> {name.en}</span>}
            </h1>
            <button className={styles.navBtn} onClick={() => go(nextId, 'left')} disabled={nextId === null} aria-label="Pokémon suivant">
              <IconChevronRight />
            </button>
          </div>
          {formName && <span className={styles.category}>{formName.fr}</span>}
          {s.g && <span className={styles.category}>{s.g.fr}</span>}
          <div className={styles.types}>
            {types.map((t) => (
              <TypeChip key={t} type={typeKey(t)} />
            ))}
          </div>
          {varieties.length > 1 && (
            <div className={styles.formSelector} data-noswipe role="tablist" aria-label="Formes">
              {varieties.map((v) => (
                <button
                  key={v.id}
                  role="tab"
                  aria-selected={v.id === p.id}
                  onClick={() => navigate(`/pokemon/${v.id}`, { replace: true })}
                >
                  {varietyLabel(v, varieties)}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className={styles.actionsRow}>
        {ctx.game && (
          <button
            className={`glass ${styles.actionChip}`}
            data-status={capturesHere?.get(s.id)}
            onClick={() => setCapture(ctx.game!.key, s.id, nextStatus(capturesHere?.get(s.id)))}
          >
            <CaptureBadge status={capturesHere?.get(s.id)} size={18} />
            {capturesHere?.get(s.id) ? CAPTURE_LABELS[capturesHere.get(s.id)!] : 'Noter la capture'}
          </button>
        )}
        <button className={`glass ${styles.actionChip}`} aria-pressed={compare.ids.includes(p.id)} onClick={() => compare.toggle(p.id)}>
          {compare.ids.includes(p.id) ? 'Dans le comparateur' : `Comparer (${compare.ids.length}/${COMPARE_MAX})`}
        </button>
        {compare.ids.length >= 2 && (
          <button className={`glass ${styles.actionChip}`} onClick={() => navigate('/comparer')}>
            Ouvrir le comparateur
          </button>
        )}
      </div>

      <div className={styles.tabs} role="tablist" data-noswipe>
        {SECTIONS.map((sec) => (
          <button key={sec} role="tab" aria-selected={sec === section} className={styles.tab} onClick={() => setSection(sec)}>
            {sec}
          </button>
        ))}
      </div>

      <section key={`${p.id}-${section}`} className={`glass hud ${styles.panel}`}>
        {section === 'Infos' && <InfoSection {...props} />}
        {section === 'Stats' && <StatsSection {...props} />}
        {section === 'Défense' && <DefenseSection {...props} types={types} />}
        {section === 'Talents' && <AbilitiesSection {...props} />}
        {section === 'Évolutions' && <EvolutionSection {...props} shiny={shiny} />}
        {section === 'Attaques' && <MovesSection {...props} />}
        {section === 'Lieux' && <LocationsSection {...props} />}
        {section === 'Formes' && <FormsSection {...props} shiny={shiny} />}
        {section === 'Sprites' && <SpritesSection p={p} />}
      </section>

      {ctx.game && <p className={styles.context}>Données affichées pour {ctx.game.n.fr}.</p>}
    </div>
  )
}
