import { spriteUrl, useMedia } from '../../data/media'
import type { Pokemon } from '../../data/schema'
import { BallLoader } from '../BallLoader'
import { Missing } from './Sections'
import styles from '../../pages/fiche.module.css'

/** Galerie de tous les sprites du Pokémon, jeu par jeu (normal, shiny, animés). */
export function SpritesSection({ p }: { p: Pokemon }) {
  const media = useMedia()
  if (!media) return <BallLoader size={32} />
  const sets = media.sets.filter((set) => [set.front, set.shiny, set.anim, set.animShiny].some((l) => l.includes(p.id)))
  if (!sets.length) return <Missing>Aucun sprite de jeu disponible pour cette forme.</Missing>
  return (
    <div className={styles.spriteSets}>
      {sets.map((set) => {
        const tiles: { label: string; url: string }[] = []
        if (set.anim.includes(p.id)) tiles.push({ label: 'Animé', url: spriteUrl(set.key, p.id, false, true, set.animExt) })
        if (set.animShiny.includes(p.id)) tiles.push({ label: 'Animé shiny', url: spriteUrl(set.key, p.id, true, true, set.animExt) })
        if (set.front.includes(p.id)) tiles.push({ label: 'Normal', url: spriteUrl(set.key, p.id, false, false) })
        if (set.shiny.includes(p.id)) tiles.push({ label: 'Shiny', url: spriteUrl(set.key, p.id, true, false) })
        return (
          <section key={set.key} className={styles.spriteSet}>
            <h3 className={styles.subTitle}>{set.label}</h3>
            <div className={styles.spriteTiles}>
              {tiles.map((t) => (
                <figure key={t.label} className={styles.spriteTile}>
                  <span className={`display ${styles.spriteBox}`}>
                    <img src={t.url} alt={`${set.label}, ${t.label}`} loading="lazy" data-pixel={set.pixel || undefined} />
                  </span>
                  <figcaption className="readout">{t.label}</figcaption>
                </figure>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}
