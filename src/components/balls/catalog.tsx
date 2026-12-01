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
  /** Couleur du bouton central (blanc par défaut) */
  button?: Shades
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
    // Turquoise, larges sangles noires en filet (une horizontale, deux verticales)
    top: ['#8ae6dc', '#2bb3a6', '#126b63'],
    marks: () => (
      <g fill="#1c1c21">
        <path d="M-400 26 Q100 2 600 26 L600 48 Q100 24 -400 48 Z" />
        <path d="M44 100 Q40 40 62 -600 L88 -600 Q62 40 68 100 Z" />
        <path d="M156 100 Q160 40 138 -600 L112 -600 Q138 40 132 100 Z" />
      </g>
    ),
  },
  quick: {
    name: 'Rapide Ball',
    // Jaune et bleu en dents de scie, jusque sur la moitié basse
    top: ['#ffef8a', '#f5d218', '#9a8206'],
    bottom: ['#ffef8a', '#f5d218', '#9a8206'],
    marks: () => (
      <g fill="#2f7fe0">
        <path d="M-400 -600 H600 V20 L170 20 L150 44 L130 18 L100 50 L70 18 L50 44 L30 20 L-400 20 Z" />
        <path d="M-400 100 H18 L36 74 L10 52 L-400 52 Z" />
        <path d="M600 100 H182 L164 74 L190 52 L600 52 Z" />
      </g>
    ),
    bottomMarks: () => (
      <g fill="#2f7fe0">
        <path d="M-400 700 H600 V176 L160 176 L138 152 L116 178 L100 150 L84 178 L62 152 L40 176 L-400 176 Z" />
        <path d="M-400 100 H18 L40 128 L12 146 L-400 146 Z" />
        <path d="M600 100 H182 L160 128 L188 146 L600 146 Z" />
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
    // Bleu ciel, calotte blanche ondulée ; bas bleu, vague bleu marine
    top: ['#9fd8ff', '#4fa8ec', '#1f5f9a'],
    bottom: ['#7fc0f5', '#3a86d6', '#173f78'],
    marks: () => (
      <path d="M-400 -600 H600 V58 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 Z" fill="#eef8ff" />
    ),
    bottomMarks: () => (
      <path d="M-400 700 H600 V150 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 q-25 14 -50 0 q-25 -14 -50 0 Z" fill="#1d4f9a" />
    ),
  },
  safari: {
    name: 'Safari Ball',
    // Camouflage orange, vert et beige ; bas blanc
    top: ['#f0b46a', '#d58a3c', '#7a4a16'],
    defs: (id) => (
      <pattern id={`${id}-camo`} width="96" height="70" patternUnits="userSpaceOnUse" patternTransform="scale(1.35)">
        <path d="M4 10 q14 -12 30 -2 q12 8 4 18 q-10 10 -26 4 q-14 -6 -8 -20 Z" fill="#5f8a4a" />
        <path d="M52 36 q18 -10 32 2 q8 10 -4 18 q-16 8 -30 -2 q-8 -10 2 -18 Z" fill="#5f8a4a" />
        <path d="M44 4 q12 -6 20 4 q4 8 -8 10 q-14 2 -12 -14 Z" fill="#ead5a2" />
        <path d="M8 46 q10 -8 22 0 q6 8 -6 12 q-14 2 -16 -12 Z" fill="#ead5a2" />
        <path d="M70 60 q8 -6 18 0 q2 8 -10 8 q-10 0 -8 -8 Z" fill="#3f6a34" />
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
    // Sphère bleu-violet quadrillée de bleu clair, quatre griffes dorées, bague bleu clair
    top: ['#5a6ae8', '#2a2fa0', '#120f4a'],
    bottom: ['#6a4ad8', '#3a1f9a', '#170a48'],
    band: '#22237a',
    buttonRing: '#4fc6f2',
    marks: () => (
      <g>
        <g fill="none" stroke="#6fd6ff" strokeWidth="4">
          <path d="M-400 66 Q100 46 600 66" />
          <path d="M-400 32 Q100 14 600 32" />
          <ellipse cx="100" cy="100" rx="36" ry="92" />
          <ellipse cx="100" cy="100" rx="70" ry="92" />
          <path d="M100 100 V-600" />
        </g>
        <g fill="#f2c94c" stroke="#9a7412" strokeWidth="2">
          <path d="M12 78 Q16 22 72 12 Q34 34 34 82 Z" />
          <path d="M188 78 Q184 22 128 12 Q166 34 166 82 Z" />
        </g>
      </g>
    ),
    bottomMarks: () => (
      <g>
        <g fill="none" stroke="#6fd6ff" strokeWidth="4">
          <path d="M-400 134 Q100 154 600 134" />
          <path d="M-400 168 Q100 186 600 168" />
          <ellipse cx="100" cy="100" rx="36" ry="92" />
          <ellipse cx="100" cy="100" rx="70" ry="92" />
          <path d="M100 100 V700" />
        </g>
        <g fill="#f2c94c" stroke="#9a7412" strokeWidth="2">
          <path d="M12 122 Q16 178 72 188 Q34 166 34 118 Z" />
          <path d="M188 122 Q184 178 128 188 Q166 166 166 118 Z" />
        </g>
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
    // Rouge orangé, bande jaune verticale portant deux cercles noirs cerclés de jaune
    top: ['#ff8a6a', '#e8402c', '#8e1a0c'],
    marks: () => (
      <g>
        <path d="M72 100 L72 -600 H128 V100 Z" fill="#ffd21f" />
        <circle cx="100" cy="64" r="15" fill="#1c1c21" />
        <circle cx="100" cy="24" r="15" fill="#1c1c21" />
      </g>
    ),
  },
  cherish: {
    name: 'Mémoire Ball',
    // Entièrement rouge, bouton rouge cerclé de noir
    top: ['#ff7a6a', '#e3221c', '#7a0a08'],
    bottom: ['#ff6a5a', '#d01a14', '#6a0806'],
    buttonRing: '#1c1c21',
    button: ['#ff8a7a', '#e3221c', '#8e0a08'],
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
