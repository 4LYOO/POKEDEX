import { useId } from 'react'
import { BALLS, DEFAULT_BOTTOM, type BallDef, type BallKind } from './catalog'

export { BALL_KINDS, BALL_NAMES, type BallKind } from './catalog'

type Props = {
  kind: BallKind
  size?: number | string
  /**
   * icon : Ball entière dans un cercle.
   * top / bottom : moitié d'écran, la Ball remplit tout l'espace (voir BallCurtain).
   */
  mode?: 'icon' | 'top' | 'bottom'
  /** viewBox en coordonnées de Ball (modes top / bottom) */
  viewBox?: string
  /** Demi-étendue visible en coordonnées de Ball : règle les dégradés en plein écran */
  extent?: number
  /** Classe appliquée au bouton central (clignotement, pulsation) */
  buttonClassName?: string
  className?: string
  title?: string
}

const FAR = 4000

/** Ball dessinée en vectoriel, avec effet de verre et de relief. */
export function Ball({
  kind,
  size = 120,
  mode = 'icon',
  viewBox,
  extent = 100,
  buttonClassName,
  className,
  title,
}: Props) {
  const raw = useId()
  const id = 'b' + raw.replace(/[^a-zA-Z0-9]/g, '')
  const def: BallDef = BALLS[kind]
  const [tl, tb, td] = def.top
  const [bl, bb, bd] = def.bottom ?? DEFAULT_BOTTOM
  const icon = mode === 'icon'
  const showTop = mode !== 'bottom'
  const showBottom = mode !== 'top'
  const E = extent
  const ring = def.buttonRing ?? '#14141b'

  return (
    <svg
      viewBox={icon ? '0 0 200 200' : viewBox}
      preserveAspectRatio={icon ? undefined : 'none'}
      width={size}
      height={size}
      className={className}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <radialGradient id={`${id}-top`} gradientUnits="userSpaceOnUse" cx={100 - 0.3 * E} cy={100 - 0.6 * E} r={1.6 * E}>
          <stop offset="0%" stopColor={tl} />
          <stop offset="45%" stopColor={tb} />
          <stop offset="100%" stopColor={td} />
        </radialGradient>
        <radialGradient id={`${id}-bottom`} gradientUnits="userSpaceOnUse" cx={100 - 0.3 * E} cy={100 - 0.4 * E} r={1.8 * E}>
          <stop offset="0%" stopColor={bl} />
          <stop offset="55%" stopColor={bb} />
          <stop offset="100%" stopColor={bd} />
        </radialGradient>
        <radialGradient id={`${id}-btn`} cx="40%" cy="35%" r="75%">
          <stop offset="0%" stopColor={def.button?.[0] ?? '#ffffff'} />
          <stop offset="70%" stopColor={def.button?.[1] ?? '#e9ebf2'} />
          <stop offset="100%" stopColor={def.button?.[2] ?? '#a9aec0'} />
        </radialGradient>
        <radialGradient id={`${id}-spec`} cx="32%" cy="22%" r="45%">
          <stop offset="0%" stopColor="#ffffff" stopOpacity="0.75" />
          <stop offset="60%" stopColor="#ffffff" stopOpacity="0.08" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
        </radialGradient>
        {/* Ombre sphérique : vignette sur les bords */}
        <radialGradient id={`${id}-shade`} gradientUnits="userSpaceOnUse" cx="100" cy={100 - 0.4 * E} r={1.25 * E}>
          <stop offset="65%" stopColor="#000000" stopOpacity="0" />
          <stop offset="100%" stopColor="#000000" stopOpacity={icon ? 0.38 : 0.35} />
        </radialGradient>
        <clipPath id={`${id}-ball`}>
          <circle cx="100" cy="100" r="92" />
        </clipPath>
        <clipPath id={`${id}-upper`}>
          <rect x={-FAR} y={-FAR} width={2 * FAR} height={FAR + 100} />
        </clipPath>
        <clipPath id={`${id}-lower`}>
          <rect x={-FAR} y="100" width={2 * FAR} height={FAR} />
        </clipPath>
        {def.defs?.(id)}
      </defs>

      <g clipPath={icon ? `url(#${id}-ball)` : undefined}>
        {showTop && (
          <g clipPath={`url(#${id}-upper)`}>
            <rect x={-FAR} y={-FAR} width={2 * FAR} height={FAR + 100} fill={`url(#${id}-top)`} />
            {def.marks?.(id)}
          </g>
        )}
        {showBottom && (
          <g clipPath={`url(#${id}-lower)`}>
            <rect x={-FAR} y="100" width={2 * FAR} height={FAR} fill={`url(#${id}-bottom)`} />
            {def.bottomMarks?.(id)}
          </g>
        )}
        {/* Relief et reflets */}
        <rect x={-FAR} y={-FAR} width={2 * FAR} height={2 * FAR} fill={`url(#${id}-shade)`} pointerEvents="none" />
        {showTop &&
          (icon ? (
            <ellipse cx="68" cy="46" rx="44" ry="26" transform="rotate(-28 68 46)" fill={`url(#${id}-spec)`} />
          ) : (
            // Plein écran : grand reflet doux en haut à gauche
            <ellipse
              cx={100 - 0.45 * E}
              cy={100 - 0.72 * E}
              rx={0.6 * E}
              ry={0.3 * E}
              transform={`rotate(-20 ${100 - 0.45 * E} ${100 - 0.72 * E})`}
              fill={`url(#${id}-spec)`}
              opacity="0.55"
            />
          ))}
        {/* Bande centrale */}
        <rect x={-FAR} y="92" width={2 * FAR} height="16" fill={def.band ?? '#14141b'} />
        <rect x={-FAR} y="92" width={2 * FAR} height="1.2" fill="rgba(255,255,255,0.18)" />
      </g>

      {/* Bouton central */}
      <circle cx="100" cy="100" r="27" fill={ring} />
      <circle cx="100" cy="100" r="19" fill={`url(#${id}-btn)`} />
      <circle cx="100" cy="100" r="11" fill="none" stroke="rgba(20,20,27,0.22)" strokeWidth="2" />
      <circle cx="100" cy="100" r="19" className={buttonClassName} fill="transparent" />

      {/* Liseré de verre */}
      {icon && <circle cx="100" cy="100" r="91" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />}
    </svg>
  )
}
