import type { ReactNode } from 'react'

/**
 * Catalogue des Balls. Les dessins sont exprimés dans l'espace d'une Ball de 200x200
 * (centre 100,100, rayon 92, moitié haute : y < 100).
 * Les marquages peuvent déborder du cercle (vers le haut, sur les côtés) : en icône ils
 * sont découpés par le cercle, en plein écran ils prolongent le motif jusqu'aux bords.
 */
export type Shades = [light: string, base: string, dark: string]

export type BallDef = {
  name: string
  top: Shades
  bottom?: Shades
  band?: string
  buttonRing?: string
  /** <defs> propres à la Ball (motifs…), id = préfixe unique */
  defs?: (id: string) => ReactNode
  /** Marquages de la moitié haute */
  marks?: (id: string) => ReactNode
  /** Marquages de la moitié basse */
  bottomMarks?: (id: string) => ReactNode
}

const WHITE: Shades = ['#ffffff', '#e6e8ef', '#8d93a6']
const BLACK: Shades = ['#4a4a52', '#1c1c21', '#050506']

export const BALLS = {
  poke: {
    name: 'Poké Ball',
    top: ['#ff5a5f', '#e3132b', '#8e0a1c'],
  },
  great: {
    name: 'Super Ball',
    top: ['#5fa0ff', '#2563d8', '#123c8f'],
    marks: () => (
      <g fill="#e8283c">
        {/* Bandes rouges prolongées vers le haut (visibles en plein écran) */}
        <path d="M16 100 L52 100 Q48 40 60 -600 L24 -600 Q10 40 16 100 Z" />
        <path d="M184 100 L148 100 Q152 40 140 -600 L176 -600 Q190 40 184 100 Z" />
      </g>
    ),
  },
  ultra: {
    name: 'Hyper Ball',
    top: ['#4a4a55', '#24242b', '#0d0d12'],
    marks: () => (
      <path
        fill="#f5c518"
        d="M34 100 L64 100 L66 60 L134 60 L136 100 L166 100 L170 -600 L134 -600 L134 30 L66 30 L66 -600 L30 -600 Z"
      />
    ),
  },
  master: {
    name: 'Master Ball',
    top: ['#b07ae0', '#7434b0', '#3f1670'],
    marks: () => (
      <g>
        <circle cx="40" cy="68" r="22" fill="#e6559c" />
        <circle cx="160" cy="68" r="22" fill="#e6559c" />
        <path
          d="M78 64 L78 30 L100 50 L122 30 L122 64"
          fill="none"
          stroke="#f7f3ff"
          strokeWidth="9"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
      </g>
    ),
  },
  dusk: {
    name: 'Sombre Ball',
    top: ['#3f5a3c', '#1b2a1a', '#070c07'],
    bottom: BLACK,
    marks: () => (
      <g fill="none" stroke="#7bd94a" strokeLinecap="round">
        <path d="M30 84 A72 72 0 0 1 170 84" strokeWidth="7" />
        <path d="M58 44 Q100 22 142 44" strokeWidth="5" opacity="0.85" />
        <circle cx="38" cy="54" r="6" fill="#ff7a2e" stroke="none" />
        <circle cx="162" cy="54" r="6" fill="#ff7a2e" stroke="none" />
      </g>
    ),
  },
  timer: {
    name: 'Chrono Ball',
    top: WHITE,
    marks: () => (
      <g>
        <path d="M-400 -600 H600 V46 Q100 26 -400 46 Z" fill="#e3132b" />
        <path d="M-400 58 Q100 38 600 58" stroke="#14141b" strokeWidth="5" fill="none" />
        <path d="M-400 74 Q100 56 600 74" stroke="#14141b" strokeWidth="5" fill="none" />
      </g>
    ),
  },
  premier: {
    name: 'Honor Ball',
    top: WHITE,
    band: '#d40f2c',
    buttonRing: '#d40f2c',
  },
  heal: {
    name: 'Soin Ball',
    top: ['#ffb6d4', '#f06aa6', '#a8336a'],
    marks: () => (
      <g>
        <path d="M-400 70 Q100 52 600 70 L600 82 Q100 64 -400 82 Z" fill="#ffe7f1" />
        <path d="M92 24 h16 v14 h14 v16 h-14 v14 h-16 v-14 h-14 v-16 h14 z" fill="#ffe7f1" />
      </g>
    ),
  },
  net: {
    name: 'Filet Ball',
    top: ['#8ae6ec', '#2bb3bf', '#136b73'],
    defs: (id) => (
      <pattern id={`${id}-net`} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45 100 100)">
        <path d="M0 0 H22 M0 0 V22" stroke="#10363a" strokeWidth="3.2" />
      </pattern>
    ),
    marks: (id) => <rect x="-600" y="-900" width="1400" height="1000" fill={`url(#${id}-net)`} opacity="0.85" />,
  },
  quick: {
    name: 'Rapide Ball',
    top: ['#6fb0ff', '#1f5fd0', '#0c2d70'],
    marks: () => (
      <g fill="#ffd21f">
        <path d="M91 100 L109 100 L112 -600 L88 -600 Z" />
        <path d="M-400 44 Q100 22 600 44 L600 58 Q100 36 -400 58 Z" />
      </g>
    ),
  },
  luxury: {
    name: 'Luxe Ball',
    top: ['#40404a', '#17171c', '#000000'],
    bottom: BLACK,
    band: '#c9a23f',
    marks: () => (
      <g>
        <path d="M-400 62 Q100 44 600 62 L600 80 Q100 62 -400 80 Z" fill="#d8202f" />
        <path d="M-400 58 Q100 40 600 58" stroke="#e2bd55" strokeWidth="3" fill="none" />
        <path d="M-400 84 Q100 66 600 84" stroke="#e2bd55" strokeWidth="3" fill="none" />
        <path d="M84 36 L92 24 L100 34 L108 24 L116 36 Z" fill="#e2bd55" />
      </g>
    ),
  },
  dive: {
    name: 'Scuba Ball',
    top: ['#7fc8ff', '#1d7fd6', '#0b3d78'],
    marks: () => (
      <g fill="none" stroke="#e8f6ff" strokeWidth="6" strokeLinecap="round">
        {[30, 52, 74].map((y) => (
          <path key={y} d={`M-400 ${y} ${'q12.5 -9 25 0 q12.5 9 25 0 '.repeat(40)}`} />
        ))}
      </g>
    ),
  },
  safari: {
    name: 'Safari Ball',
    top: ['#b4c47a', '#748440', '#3a4520'],
    bottom: ['#fbf3dc', '#dccc9c', '#8f8058'],
    defs: (id) => (
      <pattern id={`${id}-camo`} width="64" height="48" patternUnits="userSpaceOnUse">
        <ellipse cx="14" cy="12" rx="11" ry="7" fill="#3f4a1f" />
        <ellipse cx="46" cy="30" rx="13" ry="8" fill="#4d5a27" />
        <ellipse cx="22" cy="38" rx="8" ry="5" fill="#a9905a" />
        <ellipse cx="52" cy="8" rx="7" ry="5" fill="#a9905a" />
      </pattern>
    ),
    marks: (id) => <rect x="-600" y="-900" width="1400" height="1000" fill={`url(#${id}-camo)`} />,
  },
  love: {
    name: 'Love Ball',
    top: ['#ffc4dc', '#ff6fae', '#b13a74'],
    marks: () => (
      <path
        d="M100 70 C70 50 66 26 84 22 C94 20 100 28 100 32 C100 28 106 20 116 22 C134 26 130 50 100 70 Z"
        fill="#fff0f6"
      />
    ),
  },
  moon: {
    name: 'Lune Ball',
    top: ['#a9bde2', '#4f6aa6', '#26365e'],
    marks: () => (
      <g>
        <path d="M100 20 A26 26 0 1 0 126 54 A21 21 0 1 1 100 20 Z" fill="#ffd94a" />
        <circle cx="146" cy="44" r="7" fill="#8ea2c9" />
        <circle cx="56" cy="40" r="5" fill="#8ea2c9" />
        <circle cx="160" cy="74" r="4" fill="#8ea2c9" />
      </g>
    ),
  },
} satisfies Record<string, BallDef>

export type BallKind = keyof typeof BALLS

export const BALL_KINDS = Object.keys(BALLS) as BallKind[]

export const BALL_NAMES = Object.fromEntries(BALL_KINDS.map((k) => [k, BALLS[k].name])) as Record<BallKind, string>

export const DEFAULT_BOTTOM = WHITE
