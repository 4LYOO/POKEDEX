import { useEffect, useRef, useState } from 'react'
import { animatedModel, cryUrl, spriteForGame, useMedia } from '../../data/media'
import { pad } from '../../data/labels'
import type { Pokemon, Species } from '../../data/schema'
import type { GameContext } from '../../data/games'
import { useSettings } from '../../state/settings'
import { PokemonImage } from '../pokedex/PokemonImage'
import styles from '../../pages/fiche.module.css'

type View = 'art' | 'sprite' | 'anim'

/** Écran du Pokédex : artwork, sprite du jeu ou modèle animé ; bouton rouge = cri. */
export function Hero({ p, s, ctx, shiny, name }: { p: Pokemon; s: Species; ctx: GameContext; shiny: boolean; name: string }) {
  const media = useMedia()
  const { settings } = useSettings()
  const sprite = media ? spriteForGame(media, ctx.game?.key ?? null, p.id, shiny, settings.version) : null
  const model = media ? animatedModel(media, p.id, shiny) : null
  // Par défaut : le sprite du jeu sélectionné s'il existe, sinon l'artwork
  const [view, setView] = useState<View | null>(null)
  const current: View = view ?? (sprite ? 'sprite' : 'art')
  const views: { v: View; label: string }[] = [{ v: 'art', label: 'Artwork' }]
  if (sprite) views.push({ v: 'sprite', label: sprite.animated ? 'Sprite animé' : 'Sprite du jeu' })
  if (model && !sprite?.animated) views.push({ v: 'anim', label: 'Animé 3D' })

  const hasLatest = !!media?.cries.latest.includes(p.id)
  const hasLegacy = !!media?.cries.legacy.includes(p.id)
  const [legacy, setLegacy] = useState(false)
  const [playing, setPlaying] = useState(false)
  const audio = useRef<HTMLAudioElement | null>(null)
  useEffect(() => () => audio.current?.pause(), [])

  const playCry = () => {
    if (!hasLatest && !hasLegacy) return
    audio.current?.pause()
    const a = new Audio(cryUrl(p.id, legacy && hasLegacy ? true : !hasLatest))
    a.volume = 0.8
    audio.current = a
    setPlaying(true)
    a.onended = a.onerror = () => setPlaying(false)
    a.play().catch(() => setPlaying(false))
  }

  return (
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
            {current === 'sprite' && sprite ? sprite.set.label : current === 'anim' ? 'Modèle 3D' : shiny ? 'Shiny' : 'Analyse'}
          </span>
          <span className={`readout ${styles.screenNum}`}>N° {pad(s.id)}</span>
          {current === 'art' || (current === 'sprite' && !sprite) || (current === 'anim' && !model) ? (
            <PokemonImage key={`${p.id}-${shiny}`} id={p.id} kind={shiny ? 'shiny' : 'art'} className={styles.artwork} alt={name} eager />
          ) : (
            <img
              key={`${p.id}-${current}-${shiny}`}
              className={styles.sprite}
              data-pixel={(current === 'sprite' && sprite?.pixel) || undefined}
              src={current === 'sprite' ? sprite!.url : model!}
              alt={name}
            />
          )}
          {views.length > 1 && (
            <div className={styles.viewSwitch} role="radiogroup" aria-label="Affichage">
              {views.map(({ v, label }) => (
                <button key={v} role="radio" aria-checked={current === v} onClick={() => setView(v)}>
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className={styles.bezelBottom}>
          <button
            className={styles.cryButton}
            data-playing={playing || undefined}
            onClick={playCry}
            disabled={!hasLatest && !hasLegacy}
            aria-label={hasLatest || hasLegacy ? `Écouter le cri${legacy ? ' d’origine' : ''}` : 'Cri indisponible'}
          />
          {hasLegacy && (
            <button className={styles.cryMode} aria-pressed={legacy} onClick={() => setLegacy((v) => !v)}>
              {legacy ? 'Cri d’origine' : 'Cri actuel'}
            </button>
          )}
          <span className={styles.speaker} aria-hidden>
            <i />
            <i />
            <i />
            <i />
          </span>
        </div>
      </div>
    </div>
  )
}
