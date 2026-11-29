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


const WOOD: Shades = ['#d9a56a', '#9a6230', '#4a2a10']
const BRASS = '#b8913e'

/** Balls de Hisui : moitié basse en bois, bande et rivets en laiton. */
function hisui(name: string, top: Shades, marks?: () => ReactNode): BallDef {
  return {
    name,
    top,
    bottom: WOOD,
    band: BRASS,
    buttonRing: '#5a3a14',
    marks: () => (
      <g>
        {marks?.()}
        {[20, 48, 152, 180].map((x) => (
          <circle key={x} cx={x} cy="88" r="3.5" fill="#e0c070" stroke="#6a4a14" strokeWidth="1" />
        ))}
      </g>
    ),
    bottomMarks: () => (
      <g fill="none" stroke="#5a3414" strokeWidth="1.6" opacity="0.45">
        {[118, 134, 152, 172, 196, 226, 262].map((y, i) => (
          <path key={y} d={`M-400 ${y} Q${40 + i * 18} ${y + 6} 100 ${y} T600 ${y}`} />
        ))}
      </g>
    ),
  }
}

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
  level: {
    name: 'Niveau Ball',
    top: ['#ff6a5a', '#d8231f', '#7c0c0c'],
    bottom: BLACK,
    marks: () => (
      <g>
        <path d="M-400 70 Q100 52 600 70 L600 84 Q100 66 -400 84 Z" fill="#ffcf2e" />
        <path d="M-400 40 Q100 22 600 40 L600 48 Q100 30 -400 48 Z" fill="#ffcf2e" />
      </g>
    ),
  },
  lure: {
    name: 'Appât Ball',
    top: ['#7fb8ff', '#2f6fd6', '#123a80'],
    marks: () => (
      <g>
        <path d="M-400 56 Q100 36 600 56 L600 76 Q100 56 -400 76 Z" fill="#e3283c" />
        <path d="M-400 52 Q100 32 600 52" stroke="#ffd34a" strokeWidth="4" fill="none" />
        <path d="M-400 80 Q100 60 600 80" stroke="#ffd34a" strokeWidth="4" fill="none" />
      </g>
    ),
  },
  heavy: {
    name: 'Masse Ball',
    top: ['#c3ccd6', '#7d8894', '#3a424c'],
    marks: () => (
      <g>
        <path d="M-400 64 Q100 46 600 64 L600 80 Q100 62 -400 80 Z" fill="#2f6fd6" />
        {[30, 70, 130, 170].map((x) => (
          <circle key={x} cx={x} cy="46" r="5" fill="#4b545e" stroke="#e1e6ec" strokeWidth="1.5" />
        ))}
      </g>
    ),
  },
  friend: {
    name: 'Copain Ball',
    top: ['#8be08a', '#2f9e44', '#145224'],
    marks: () => (
      <g fill="#e8283c">
        <ellipse cx="100" cy="40" rx="16" ry="26" />
        <ellipse cx="46" cy="66" rx="22" ry="12" transform="rotate(-25 46 66)" />
        <ellipse cx="154" cy="66" rx="22" ry="12" transform="rotate(25 154 66)" />
      </g>
    ),
  },
  fast: {
    name: 'Speed Ball',
    top: WHITE,
    marks: () => (
      <g>
        <path d="M-400 -600 H600 V36 Q100 16 -400 36 Z" fill="#e3132b" />
        <path d="M60 50 L140 50 L128 62 L72 62 Z" fill="#ffcf2e" />
        <path d="M72 70 L128 70 L118 80 L82 80 Z" fill="#ffcf2e" />
      </g>
    ),
  },
  sport: {
    name: "Compét'Ball",
    top: ['#ffb45a', '#f07a1a', '#8a3a06'],
    defs: (id) => (
      <pattern id={`${id}-sport`} width="30" height="26" patternUnits="userSpaceOnUse">
        <circle cx="8" cy="8" r="4.5" fill="#7a3006" />
        <circle cx="23" cy="20" r="4.5" fill="#7a3006" />
      </pattern>
    ),
    marks: (id) => <rect x="-600" y="-900" width="1400" height="1000" fill={`url(#${id}-sport)`} />,
  },
  park: {
    name: 'Parc Ball',
    top: ['#ffd88a', '#f5a623', '#9a5a06'],
    bottom: ['#d6ecff', '#7fb8e8', '#2f5f8a'],
    marks: () => (
      <g fill="none" stroke="#2f9e44" strokeWidth="7" strokeLinecap="round">
        <path d="M-400 72 Q100 50 600 72" />
        <path d="M100 100 L100 -600" />
      </g>
    ),
  },
  dream: {
    name: 'Rêve Ball',
    top: ['#ffc7e6', '#f27cbf', '#9c3577'],
    marks: () => (
      <g fill="#c86fe0">
        <circle cx="62" cy="58" r="13" />
        <circle cx="100" cy="36" r="16" />
        <circle cx="138" cy="58" r="13" />
        <circle cx="30" cy="30" r="8" />
        <circle cx="170" cy="30" r="8" />
      </g>
    ),
  },
  beast: {
    name: 'Ultra Ball',
    top: ['#4a7bd8', '#1b3a8f', '#0a1638'],
    marks: () => (
      <g fill="none" strokeLinecap="round">
        <path d="M100 100 L100 -600" stroke="#5ff2ff" strokeWidth="6" />
        <path d="M40 100 Q40 50 80 20 L80 -600" stroke="#5ff2ff" strokeWidth="4" />
        <path d="M160 100 Q160 50 120 20 L120 -600" stroke="#5ff2ff" strokeWidth="4" />
        <circle cx="60" cy="58" r="6" fill="#ffd21f" stroke="none" />
        <circle cx="140" cy="58" r="6" fill="#ffd21f" stroke="none" />
      </g>
    ),
  },
  nest: {
    name: 'Faiblo Ball',
    top: ['#a6e07a', '#4f9a2c', '#1f4a10'],
    marks: () => (
      <g fill="none" stroke="#e6d24a" strokeWidth="6" strokeLinecap="round">
        <path d="M100 100 Q60 60 30 -20" />
        <path d="M100 100 Q140 60 170 -20" />
        <path d="M100 100 L100 -600" />
      </g>
    ),
  },
  repeat: {
    name: 'Bis Ball',
    top: ['#ff9a5a', '#e2511f', '#7c1f06'],
    marks: () => (
      <g fill="none" stroke="#ffd34a" strokeWidth="6">
        <circle cx="66" cy="52" r="22" />
        <circle cx="134" cy="52" r="22" />
      </g>
    ),
  },
  cherish: {
    name: 'Mémoire Ball',
    top: ['#ff6a7a', '#d0122e', '#6a0614'],
    bottom: ['#e8505f', '#a80d25', '#4a0410'],
    marks: () => (
      <g fill="none" stroke="#7a0618" strokeWidth="5" strokeLinecap="round">
        <path d="M-400 30 Q100 10 600 30" />
        <path d="M-400 76 Q100 56 600 76" />
        <path d="M100 36 L112 52 L100 68 L88 52 Z" fill="#7a0618" />
        <path d="M58 44 L66 54 L58 64 L50 54 Z" fill="#7a0618" />
        <path d="M142 44 L150 54 L142 64 L134 54 Z" fill="#7a0618" />
      </g>
    ),
  },
  gs: {
    name: 'GS Ball',
    top: ['#ffe58a', '#d9a520', '#7a5606'],
    bottom: ['#ffffff', '#c9ced8', '#6c7280'],
    marks: () => (
      <text x="100" y="72" textAnchor="middle" fontSize="40" fontWeight="800" fontFamily="Arial, sans-serif" fill="#7a5606">
        GS
      </text>
    ),
  },

  /* ----- Balls de Hisui (Légendes Pokémon : Arceus) : bois, laiton et rivets ----- */
  hisuiPoke: hisui('Poké Ball (Hisui)', ['#ff6a5a', '#c8281e', '#6a0c08']),
  hisuiGreat: hisui('Super Ball (Hisui)', ['#7fb2ff', '#2f63c8', '#122e6a'], () => (
    <path d="M-400 46 Q100 26 600 46 L600 58 Q100 38 -400 58 Z" fill="#d8323a" />
  )),
  hisuiUltra: hisui('Hyper Ball (Hisui)', ['#d6dbe2', '#8c949e', '#3e444c'], () => (
    <path d="M-400 46 Q100 26 600 46 L600 58 Q100 38 -400 58 Z" fill="#ffcf2e" />
  )),
  hisuiHeavy: hisui('Masse Ball (Hisui)', ['#a9a49c', '#6b665e', '#2f2c28']),
  leaden: hisui('Mégamasse Ball', ['#8f99a6', '#4f5966', '#1f252c'], () => (
    <path d="M-400 46 Q100 26 600 46 L600 58 Q100 38 -400 58 Z" fill="#4f8fe0" />
  )),
  gigaton: hisui('Gigamasse Ball', ['#7a7f88', '#3a3e45', '#121417'], () => (
    <g fill="#ffcf2e">
      <path d="M-400 40 Q100 20 600 40 L600 50 Q100 30 -400 50 Z" />
      <path d="M-400 58 Q100 38 600 58 L600 66 Q100 46 -400 66 Z" />
    </g>
  )),
  feather: hisui('Plume Ball', ['#c9f0ff', '#6cc0e8', '#2a6a8f'], () => (
    <path d="M70 70 Q100 20 140 30 Q110 40 96 66 Z" fill="#ffffff" opacity="0.9" />
  )),
  wing: hisui('Aile Ball', ['#8fc6ff', '#3a7fd6', '#163c7a'], () => (
    <g fill="#ffffff" opacity="0.9">
      <path d="M100 66 Q60 30 24 44 Q56 50 72 70 Z" />
      <path d="M100 66 Q140 30 176 44 Q144 50 128 70 Z" />
    </g>
  )),
  jet: hisui('Jet Ball', ['#dfe6ee', '#9aa8b8', '#4a5666'], () => (
    <g>
      <path d="M100 66 Q56 22 14 34 Q54 46 70 72 Z" fill="#e3283c" />
      <path d="M100 66 Q144 22 186 34 Q146 46 130 72 Z" fill="#e3283c" />
      <path d="M90 100 L110 100 L104 -600 L96 -600 Z" fill="#ffcf2e" />
    </g>
  )),
  origin: {
    name: 'Origine Ball',
    top: ['#f1e6ff', '#b79be0', '#5a3f8a'],
    bottom: ['#fff8e0', '#e8d29a', '#8a7238'],
    band: '#c9a23f',
    buttonRing: '#c9a23f',
    marks: () => (
      <g fill="none" stroke="#e2bd55" strokeWidth="4">
        <circle cx="100" cy="52" r="24" />
        <path d="M100 28 L100 -600 M76 52 L-400 52 M124 52 L600 52" />
      </g>
    ),
  },
  strange: {
    name: 'Étrange Ball',
    top: ['#9fe8d0', '#3aa88a', '#124a3c'],
    bottom: ['#d6c8f0', '#8a6fc4', '#3a2a66'],
    band: '#2a1a46',
    marks: () => (
      <g fill="#c79bff" opacity="0.85">
        <path d="M100 20 L112 54 L100 88 L88 54 Z" />
        <circle cx="54" cy="56" r="7" />
        <circle cx="146" cy="56" r="7" />
      </g>
    ),
  },
} satisfies Record<string, BallDef>

export type BallKind = keyof typeof BALLS

export const BALL_KINDS = Object.keys(BALLS) as BallKind[]

export const BALL_NAMES = Object.fromEntries(BALL_KINDS.map((k) => [k, BALLS[k].name])) as Record<BallKind, string>

export const DEFAULT_BOTTOM = WHITE
