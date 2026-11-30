import { useState } from 'react'
import { imageUrl } from '../../data/store'
import { Ball } from '../balls/Ball'
import { useSettings } from '../../state/settings'

type Props = {
  id: number
  /** art : artwork (grille, fiche) ; thumb : miniature (liste compacte) */
  kind: 'art' | 'thumb' | 'shiny'
  className?: string
  alt?: string
  eager?: boolean
}

/**
 * Image d'un Pokémon avec repli : artwork → miniature (toujours disponible hors ligne) → Ball grisée.
 * Aucune image inventée : en l'absence d'image, une silhouette neutre.
 */
export function PokemonImage({ id, kind: requested, className, alt = '', eager }: Props) {
  const { settings } = useSettings()
  // Bascule globale « afficher en shiny » : les artworks passent en shiny (repli sur la version normale)
  const kind = requested === 'art' && settings.shinyAll ? 'shiny' : requested
  const chain: ('art' | 'thumb' | 'shiny')[] = kind === 'thumb' ? ['thumb'] : kind === 'shiny' ? ['shiny', 'art', 'thumb'] : ['art', 'thumb']
  const [step, setStep] = useState(0)
  if (step >= chain.length) return <Ball kind="poke" size="60%" className={className} />
  const current = chain[step]
  return (
    <img
      key={`${id}-${current}`}
      className={className}
      src={imageUrl(current, id)}
      alt={alt}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      data-pixel={current === 'thumb' || undefined}
      onError={() => setStep((s) => s + 1)}
    />
  )
}

/**
 * Visuel d'un Pokémon dans une liste : sprite du jeu sélectionné s'il existe,
 * sinon artwork (ou miniature). Repli automatique si le sprite ne se charge pas.
 */
export function PokemonVisual({
  id,
  kind,
  sprite,
  className,
  spriteClassName,
}: {
  id: number
  kind: 'art' | 'thumb'
  sprite: { url: string; pixel: boolean } | null
  className?: string
  spriteClassName?: string
}) {
  const [failed, setFailed] = useState(false)
  if (sprite && !failed)
    return (
      <img
        key={sprite.url}
        className={spriteClassName ?? className}
        src={sprite.url}
        alt=""
        loading="lazy"
        decoding="async"
        data-pixel={sprite.pixel || undefined}
        data-sprite
        onError={() => setFailed(true)}
      />
    )
  return <PokemonImage id={id} kind={kind} className={className} />
}
