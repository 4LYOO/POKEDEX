import { useState } from 'react'
import { imageUrl } from '../../data/store'
import { Ball } from '../balls/Ball'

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
export function PokemonImage({ id, kind, className, alt = '', eager }: Props) {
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
