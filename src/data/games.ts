import type { Core, GameData } from './schema'

/** Jeux de la série principale, groupés par génération (hors DLC, hors versions japonaises d'origine). */
export function mainGamesByGen(core: Core): [number, GameData[]][] {
  const map = new Map<number, GameData[]>()
  for (const g of core.games) {
    if (g.spinOff || g.parent || g.japanOnly) continue
    map.set(g.gen, [...(map.get(g.gen) ?? []), g])
  }
  return [...map.entries()].sort((a, b) => a[0] - b[0])
}

/** Hors-séries et versions japonaises d'origine : section « Autres jeux ». */
export const otherGames = (core: Core) => core.games.filter((g) => g.spinOff || g.japanOnly)

export const dlcOf = (core: Core, key: string) => core.games.filter((g) => g.parent === key)

export const findGame = (core: Core | null, key: string) => core?.games.find((g) => g.key === key)

export const genLabel = (gen: number) => `Génération ${['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'][gen] ?? gen}`

/** Jeux où les mécaniques de formes de combat existent. */
const MEGA_GAMES = new Set([
  'x-y',
  'omega-ruby-alpha-sapphire',
  'sun-moon',
  'ultra-sun-ultra-moon',
  'lets-go-pikachu-lets-go-eevee',
  'legends-za',
  'mega-dimension',
])
const GMAX_GAMES = new Set(['sword-shield', 'the-isle-of-armor', 'the-crown-tundra'])
const PRIMAL_GAMES = new Set(['omega-ruby-alpha-sapphire', 'sun-moon', 'ultra-sun-ultra-moon'])

/** Contexte de jeu appliqué partout : génération, Pokédex, jeux concernés (DLC compris). */
export type GameContext = {
  game: GameData | null
  /** Génération utilisée pour les types, stats et tables (9 pour « Tous les jeux ») */
  gen: number
  /** Jeux couverts : le jeu, plus ses DLC si l'option est active */
  games: GameData[]
  /** Pokédex régionaux des jeux couverts, dans l'ordre */
  dexes: number[]
  /** Fichiers de learnset à consulter (le jeu de base pour les DLC) */
  learnsetKeys: string[]
  /** Ordre maximal des jeux couverts (formes introduites après : indisponibles) */
  maxOrder: number
  mega: boolean
  gmax: boolean
  primal: boolean
}

export function gameContext(core: Core, gameKey: string, includeDlc: boolean): GameContext {
  const game = findGame(core, gameKey) ?? null
  if (!game) {
    return {
      game: null,
      gen: 9,
      games: [],
      dexes: [],
      learnsetKeys: [],
      maxOrder: Infinity,
      mega: true,
      gmax: true,
      primal: true,
    }
  }
  const games = [game, ...(includeDlc ? dlcOf(core, game.key) : [])]
  const keys = new Set(games.map((g) => g.key))
  return {
    game,
    gen: game.gen,
    games,
    dexes: [...new Set(games.flatMap((g) => g.dexes ?? []))],
    learnsetKeys: [game.parent ?? game.key],
    maxOrder: Math.max(...games.map((g) => g.order)),
    mega: [...keys].some((k) => MEGA_GAMES.has(k)),
    gmax: [...keys].some((k) => GMAX_GAMES.has(k)),
    primal: [...keys].some((k) => PRIMAL_GAMES.has(k)),
  }
}
