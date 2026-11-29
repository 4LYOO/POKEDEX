import { useId } from 'react'

export type BallKind = 'poke' | 'great' | 'ultra' | 'master'

export const BALL_KINDS: BallKind[] = ['poke', 'great', 'ultra', 'master']

export const BALL_NAMES: Record<BallKind, string> = {
  poke: 'Poké Ball',
  great: 'Super Ball',
  ultra: 'Hyper Ball',
  master: 'Master Ball',
}

/** Couleurs de la moitié haute : [clair, base, sombre]. */
const TOP: Record<BallKind, [string, string, string]> = {
  poke: ['#ff5a5f', '#e3132b', '#8e0a1c'],
  great: ['#5fa0ff', '#2563d8', '#123c8f'],
  ultra: ['#4a4a55', '#24242b', '#0d0d12'],
  master: ['#b07ae0', '#7434b0', '#3f1670'],
}

type Props = {
  kind: BallKind
  size?: number | string
  /** Moitié à afficher (pour les animations d'ouverture). */
  part?: 'full' | 'top' | 'bottom'
  /** Classe appliquée au bouton central (clignotement, pulsation). */
  buttonClassName?: string
  className?: string
  title?: string
}

const TOP_HALF = 'M8 100 A92 92 0 0 1 192 100 Z'
const BOTTOM_HALF = 'M8 100 A92 92 0 0 0 192 100 Z'

/** Marquages de la moitié haute, propres à chaque Ball. */
function Markings({ kind, id }: { kind: BallKind; id: string }) {
  switch (kind) {
    case 'great':
      // Deux bandes rouges obliques de part et d'autre
      return (
        <g clipPath={`url(#${id}-clipTop)`} fill={`url(#${id}-red)`}>
          <path d="M14 96 L50 96 Q54 58 80 22 L60 12 Q24 44 14 96 Z" />
          <path d="M186 96 L150 96 Q146 58 120 22 L140 12 Q176 44 186 96 Z" />
        </g>
      )
    case 'ultra':
      // Motif jaune en « H »
      return (
        <g clipPath={`url(#${id}-clipTop)`} fill={`url(#${id}-yellow)`}>
          <path d="M36 96 L64 96 Q63 72 71 58 L129 58 Q137 72 136 96 L164 96 Q164 52 136 16 L126 36 Q100 44 74 36 L64 16 Q36 52 36 96 Z" />
        </g>
      )
    case 'master':
      return (
        <g clipPath={`url(#${id}-clipTop)`}>
          <circle cx="40" cy="68" r="22" fill={`url(#${id}-pink)`} />
          <circle cx="160" cy="68" r="22" fill={`url(#${id}-pink)`} />
          <path
            d="M78 64 L78 30 L100 50 L122 30 L122 64"
            fill="none"
            stroke="#f7f3ff"
            strokeWidth="9"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        </g>
      )
    default:
      return null
  }
}

/**
 * Ball dessinée en vectoriel. viewBox 200x200, centre (100,100).
 * Les dégradés utilisent des identifiants uniques par instance.
 */
export function Ball({ kind, size = 120, part = 'full', buttonClassName, className, title }: Props) {
  const raw = useId()
  const id = 'b' + raw.replace(/[^a-zA-Z0-9]/g, '')
  const [light, base, dark] = TOP[kind]
  const showTop = part !== 'bottom'
  const showBottom = part !== 'top'

  return (
    <svg
      viewBox="0 0 200 200"
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <radialGradient id={`${id}-top`} cx="35%" cy="25%" r="85%">
          <stop offset="0%" stopColor={light} />
          <stop offset="45%" stopColor={base} />
          <stop offset="100%" stopColor={dark} />
        </radialGradient>
        <radialGradient id={`${id}-bottom`} cx="35%" cy="30%" r="90%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="55%" stopColor="#e6e8ef" />
          <stop offset="100%" stopColor="#8d93a6" />
        </radialGradient>
        <linearGradient id={`${id}-red`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff6a6a" />
          <stop offset="100%" stopColor="#c8102e" />
        </linearGradient>
        <linearGradient id={`${id}-yellow`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffe066" />
          <stop offset="100%" stopColor="#e0a800" />
        </linearGradient>
        <radialGradient id={`${id}-pink`} cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#ff9cc9" />
          <stop offset="100%" stopColor="#d43f8d" />
        </radialGradient>
        <radialGradient id={`${id}-btn`} cx="40%" cy="35%" r="75%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="70%" stopColor="#e9ebf2" />
          <stop offset="100%" stopColor="#a9aec0" />
        </radialGradient>
        {/* Reflet spéculaire du verre */}
        <radialGradient id={`${id}-spec`} cx="32%" cy="22%" r="45%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="60%" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        {/* Ombre interne en bas pour le relief */}
        <radialGradient id={`${id}-shade`} cx="50%" cy="20%" r="85%">
          <stop offset="70%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.38" />
        </radialGradient>
        <clipPath id={`${id}-clipTop`}>
          <path d={TOP_HALF} />
        </clipPath>
        <clipPath id={`${id}-clipBall`}>
          <circle cx="100" cy="100" r="92" />
        </clipPath>
      </defs>

      {showTop && (
        <g>
          <path d={TOP_HALF} fill={`url(#${id}-top)`} />
          <Markings kind={kind} id={id} />
        </g>
      )}
      {showBottom && <path d={BOTTOM_HALF} fill={`url(#${id}-bottom)`} />}

      {/* Relief et reflets, découpés selon la moitié affichée */}
      <g clipPath={`url(#${id}-clipBall)`} pointerEvents="none">
        <path
          d={part === 'top' ? TOP_HALF : part === 'bottom' ? BOTTOM_HALF : 'M8 100 A92 92 0 1 1 192 100 A92 92 0 1 1 8 100 Z'}
          fill={`url(#${id}-shade)`}
        />
        {showTop && (
          <ellipse cx="68" cy="46" rx="44" ry="26" transform="rotate(-28 68 46)" fill={`url(#${id}-spec)`} />
        )}
      </g>

      {/* Bande centrale */}
      {showTop && <rect x="6" y="92" width="188" height="8" fill="#14141b" clipPath={`url(#${id}-clipBall)`} />}
      {showBottom && <rect x="6" y="100" width="188" height="8" fill="#14141b" clipPath={`url(#${id}-clipBall)`} />}

      {/* Bouton central */}
      <g clipPath={part === 'full' ? undefined : `url(#${id}-clipHalf)`}>
        <clipPath id={`${id}-clipHalf`}>
          <rect x="0" y={part === 'bottom' ? 100 : 0} width="200" height="100" />
        </clipPath>
        <circle cx="100" cy="100" r="27" fill="#14141b" />
        <circle cx="100" cy="100" r="19" fill={`url(#${id}-btn)`} />
        <circle cx="100" cy="100" r="11" fill="none" stroke="rgba(20,20,27,0.22)" strokeWidth="2" />
        <circle cx="100" cy="100" r="19" className={buttonClassName} fill="transparent" />
      </g>

      {/* Liseré de verre */}
      <circle
        cx="100"
        cy="100"
        r="91"
        fill="none"
        stroke="rgba(255,255,255,0.35)"
        strokeWidth="1.5"
        clipPath={part === 'full' ? undefined : `url(#${id}-clipHalf)`}
      />
    </svg>
  )
}
