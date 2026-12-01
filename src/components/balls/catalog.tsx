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
    // Coque noire, grand disque vert autour du bouton, flancs verts, bande et bague orange
    top: ['#3a3d38', '#16181a', '#050506'],
    bottom: BLACK,
    band: '#e8661c',
    buttonRing: '#e8661c',
    marks: () => (
      <g fill="#49a43a">
        <circle cx="100" cy="100" r="58" />
        <path d="M-400 -600 H22 Q6 40 14 100 H-400 Z" />
        <path d="M600 -600 H178 Q194 40 186 100 H600 Z" />
        <circle cx="100" cy="100" r="44" fill="#6cc24f" />
      </g>
    ),
    bottomMarks: () => (
      <g fill="#49a43a">
        <circle cx="100" cy="100" r="58" />
        <circle cx="100" cy="100" r="44" fill="#6cc24f" />
      </g>
    ),
  },
  timer: {
    name: 'Chrono Ball',
    // Coque blanche, calotte noire, aiguille rouge au centre, flancs rouges
    top: WHITE,
    marks: () => (
      <g>
        <path d="M-400 -600 H600 V28 Q100 8 -400 28 Z" fill="#1c1c21" />
        <path d="M-400 -600 H40 Q22 40 30 100 H-400 Z" fill="#e3132b" />
        <path d="M600 -600 H160 Q178 40 170 100 H600 Z" fill="#e3132b" />
        <path d="M88 -600 H112 V58 Q100 66 88 58 Z" fill="#e3132b" />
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
    // Rose pâle, deux bandes jaune pâle, bande et bouton bleu lavande ; bas rose puis jaune sable
    top: ['#ffe1ef', '#f5b8d8', '#b9708f'],
    bottom: ['#ffe1ef', '#f5b8d8', '#b9708f'],
    band: '#6aaee8',
    buttonRing: '#7f86d6',
    marks: () => (
      <g fill="#fbefa8">
        <path d="M44 100 Q30 40 60 -600 L84 -600 Q58 40 68 100 Z" />
        <path d="M156 100 Q170 40 140 -600 L116 -600 Q142 40 132 100 Z" />
      </g>
    ),
    bottomMarks: () => <path d="M-400 150 Q100 132 600 150 V700 H-400 Z" fill="#e2c98a" />,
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
    // Noire, calotte rayée rouge et or, bague dorée
    top: ['#40404a', '#17171c', '#000000'],
    bottom: BLACK,
    buttonRing: '#d9a93a',
    marks: () => (
      <g>
        <path d="M-400 -600 H600 V44 Q100 24 -400 44 Z" fill="#d8202f" />
        <path d="M-400 18 Q100 -2 600 18" stroke="#e2bd55" strokeWidth="5" fill="none" />
        <path d="M-400 34 Q100 14 600 34" stroke="#e2bd55" strokeWidth="5" fill="none" />
        <path d="M-400 50 Q100 30 600 50" stroke="#e2bd55" strokeWidth="4" fill="none" />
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
    // Gris anthracite, croissant jaune au sommet, flancs bleu-vert
    top: ['#6a6a72', '#3c3c44', '#141418'],
    marks: () => (
      <g>
        <path d="M-400 -600 H26 Q8 40 16 100 H-400 Z" fill="#2bb7c9" />
        <path d="M600 -600 H174 Q192 40 184 100 H600 Z" fill="#2bb7c9" />
        <path d="M-400 -600 H600 V36 Q150 70 100 44 Q50 70 -400 36 Z" fill="#ffd94a" />
        <ellipse cx="112" cy="40" rx="46" ry="26" fill="#3c3c44" />
      </g>
    ),
  },
  level: {
    name: 'Niveau Ball',
    // Jaune, calotte noire marquée d'une coche rouge
    top: ['#ffe98a', '#f5c518', '#9a7406'],
    marks: () => (
      <g>
        <path d="M-400 -600 H600 V38 Q100 18 -400 38 Z" fill="#1c1c21" />
        <path d="M70 34 L88 52 L134 12 L124 2 L88 34 L80 26 Z" fill="#e3283c" />
      </g>
    ),
  },
  lure: {
    name: 'Appât Ball',
    // Turquoise, large bande saumon au centre marquée de trois traits jaunes
    top: ['#8ff0f2', '#2bbcc6', '#126a74'],
    marks: () => (
      <g>
        <path d="M58 100 L58 -600 H142 V100 Z" fill="#ee6a6a" />
        <g stroke="#ffd34a" strokeWidth="7" strokeLinecap="round">
          <path d="M76 70 L90 24" />
          <path d="M94 70 L108 24" />
          <path d="M112 70 L126 24" />
        </g>
      </g>
    ),
  },
  heavy: {
    name: 'Masse Ball',
    // Gris acier, gros rivets bleus
    top: ['#c3ccd6', '#8a949e', '#3a424c'],
    marks: () => (
      <g fill="#1f5fd0" stroke="#0c2d70" strokeWidth="2">
        <circle cx="22" cy="62" r="20" />
        <circle cx="178" cy="62" r="20" />
        <circle cx="62" cy="34" r="11" />
        <circle cx="138" cy="34" r="11" />
        <circle cx="62" cy="72" r="8" />
        <circle cx="138" cy="72" r="8" />
      </g>
    ),
  },
  friend: {
    name: 'Copain Ball',
    // Vert, feuilles rouges en goutte et baies jaunes
    top: ['#8be08a', '#2f9e44', '#145224'],
    marks: () => (
      <g>
        <g fill="#e8283c">
          <path d="M60 30 q10 -14 20 0 q-10 18 -20 0 Z" transform="rotate(-30 70 30)" />
          <path d="M120 30 q10 -14 20 0 q-10 18 -20 0 Z" transform="rotate(30 130 30)" />
          <path d="M28 64 q10 -14 20 0 q-10 18 -20 0 Z" transform="rotate(-40 38 64)" />
          <path d="M152 64 q10 -14 20 0 q-10 18 -20 0 Z" transform="rotate(40 162 64)" />
        </g>
        <g fill="#ffd21f">
          <circle cx="100" cy="22" r="7" />
          <circle cx="86" cy="50" r="5" />
          <circle cx="114" cy="50" r="5" />
        </g>
      </g>
    ),
  },
  fast: {
    name: 'Speed Ball',
    // Rouge, flancs jaunes et éclair jaune au centre
    top: ['#ff7a6a', '#e8402c', '#8e1a0c'],
    marks: () => (
      <g fill="#ffd21f">
        <path d="M-400 -600 H40 Q20 40 30 100 H-400 Z" />
        <path d="M600 -600 H160 Q180 40 170 100 H600 Z" />
        <path d="M84 20 L128 20 L110 44 L132 44 L80 84 L96 54 L74 54 Z" />
      </g>
    ),
  },
  sport: {
    name: "Compét’Ball",
    // Rouge, emblème blanc : anneau ouvert et point central
    top: ['#ff7a6a', '#e8402c', '#8e1a0c'],
    marks: () => (
      <g>
        <path d="M122 30 A26 26 0 1 0 122 66" fill="none" stroke="#ffffff" strokeWidth="10" strokeLinecap="round" />
        <circle cx="100" cy="48" r="8" fill="#ffffff" />
        <path d="M108 48 H140" stroke="#ffffff" strokeWidth="8" strokeLinecap="round" />
      </g>
    ),
  },
  park: {
    name: 'Parc Ball',
    // Jaune, bande bleue, bague orange
    top: ['#ffe98a', '#f5c518', '#9a7406'],
    band: '#2f5fc8',
    buttonRing: '#f07a1a',
  },
  dream: {
    name: 'Rêve Ball',
    // Rose, bulles rose pâle ; bas mauve
    top: ['#ffc7e6', '#f27cbf', '#9c3577'],
    bottom: ['#e9d4ff', '#b88ee0', '#5e3d85'],
    marks: () => (
      <g fill="#ffd6ec">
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
    // Vert, larges bandes beiges ondulées
    top: ['#a6d48a', '#5f9a3c', '#2a4a18'],
    marks: () => (
      <g fill="#d9b884">
        <path d="M-400 18 Q100 -6 600 18 L600 40 Q100 16 -400 40 Z" />
        <path d="M-400 62 Q100 38 600 62 L600 84 Q100 60 -400 84 Z" />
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

} satisfies Record<string, BallDef>

export type BallKind = keyof typeof BALLS

export const BALL_KINDS = Object.keys(BALLS) as BallKind[]

export const BALL_NAMES = Object.fromEntries(BALL_KINDS.map((k) => [k, BALLS[k].name])) as Record<BallKind, string>

export const DEFAULT_BOTTOM = WHITE
