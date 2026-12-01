import type { SVGProps } from 'react'

type P = SVGProps<SVGSVGElement> & { size?: number }

const base = ({ size = 24, ...rest }: P) => ({
  width: size,
  height: size,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.8,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  ...rest,
})

/** Pokédex : boîtier, en-tête à découpe en escalier, objectif, deux voyants et écran à coin coupé (même dessin que l'icône de l'appli). */
export const IconPokedex = (p: P) => (
  <svg {...base(p)}>
    <rect x="4" y="2.5" width="16" height="19" rx="3" />
    <path d="M4 9.5 H10 L12 7.5 H20" />
    <circle cx="7.6" cy="6" r="1.6" />
    <circle cx="12" cy="5" r="0.4" fill="currentColor" />
    <circle cx="14.4" cy="5" r="0.4" fill="currentColor" />
    <path d="M7.5 12.5 H16.5 V16.6 L15.1 18 H7.5 Z" />
  </svg>
)
export const IconTeams = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="7" r="3.2" />
    <circle cx="5.5" cy="15.5" r="3.2" />
    <circle cx="18.5" cy="15.5" r="3.2" />
  </svg>
)
export const IconTracker = (p: P) => (
  <svg {...base(p)}>
    <circle cx="12" cy="12" r="9" />
    <path d="M8 12.3l2.7 2.7L16.2 9.5" />
  </svg>
)
export const IconTypes = (p: P) => (
  <svg {...base(p)}>
    <path d="M12 2.8l8 4.6v9.2l-8 4.6-8-4.6V7.4z" />
    <path d="M12 12l8-4.6M12 12v9.2M12 12L4 7.4" />
  </svg>
)
export const IconTrophy = (p: P) => (
  <svg {...base(p)}>
    <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
    <path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 3.6M17 6h2.5a2.5 2.5 0 0 1-2.6 3.6" />
    <path d="M12 14v3.5M8.5 20.5h7M9.5 20.5l.6-3h3.8l.6 3" />
  </svg>
)
export const IconMore = (p: P) => (
  <svg {...base(p)}>
    <circle cx="5.5" cy="12" r="1.4" fill="currentColor" />
    <circle cx="12" cy="12" r="1.4" fill="currentColor" />
    <circle cx="18.5" cy="12" r="1.4" fill="currentColor" />
  </svg>
)
export const IconChevronDown = (p: P) => (
  <svg {...base({ size: 16, ...p })}>
    <path d="M6 9l6 6 6-6" />
  </svg>
)
export const IconChevronRight = (p: P) => (
  <svg {...base({ size: 18, ...p })}>
    <path d="M9 6l6 6-6 6" />
  </svg>
)
export const IconBack = (p: P) => (
  <svg {...base(p)}>
    <path d="M15 5l-7 7 7 7" />
  </svg>
)
export const IconCheck = (p: P) => (
  <svg {...base({ size: 18, ...p })}>
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
)
export const IconSearch = (p: P) => (
  <svg {...base({ size: 18, ...p })}>
    <circle cx="11" cy="11" r="6.5" />
    <path d="M20 20l-4.2-4.2" />
  </svg>
)
export const IconGrid = (p: P) => (
  <svg {...base({ size: 20, ...p })}>
    <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
    <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
    <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
  </svg>
)
export const IconList = (p: P) => (
  <svg {...base({ size: 20, ...p })}>
    <path d="M9 6h11M9 12h11M9 18h11" />
    <circle cx="4.5" cy="6" r="1" fill="currentColor" />
    <circle cx="4.5" cy="12" r="1" fill="currentColor" />
    <circle cx="4.5" cy="18" r="1" fill="currentColor" />
  </svg>
)
export const IconFilter = (p: P) => (
  <svg {...base({ size: 18, ...p })}>
    <path d="M4 6h16M7 12h10M10 18h4" />
  </svg>
)
export const IconSpeaker = (p: P) => (
  <svg {...base({ size: 20, ...p })}>
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
    <path d="M15.5 9a4 4 0 010 6M18 6.5a7.5 7.5 0 010 11" />
  </svg>
)
export const IconSparkle = (p: P) => (
  <svg {...base({ size: 20, ...p })}>
    <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
    <path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
  </svg>
)
export const IconHeart = (p: P) => (
  <svg {...base({ size: 20, ...p })}>
    <path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0112 7.2a4.3 4.3 0 017.5 2.6C19.5 15.4 12 20 12 20z" />
  </svg>
)
