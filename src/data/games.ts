/**
 * Liste des jeux pour le sélecteur global.
 * Provisoire : l'étape 2 (pipeline de données) la reliera aux groupes de versions PokéAPI.
 */
export type Game = {
  id: string
  name: string
  gen: number
  region: string
  /** DLC éventuels */
  dlc?: string[]
  /** Hors série principale : n'apparaît jamais par défaut */
  spinOff?: boolean
}

export const GAMES: Game[] = [
  { id: 'red-blue', name: 'Rouge / Bleu', gen: 1, region: 'Kanto' },
  { id: 'yellow', name: 'Jaune', gen: 1, region: 'Kanto' },
  { id: 'gold-silver', name: 'Or / Argent', gen: 2, region: 'Johto' },
  { id: 'crystal', name: 'Cristal', gen: 2, region: 'Johto' },
  { id: 'ruby-sapphire', name: 'Rubis / Saphir', gen: 3, region: 'Hoenn' },
  { id: 'emerald', name: 'Émeraude', gen: 3, region: 'Hoenn' },
  { id: 'firered-leafgreen', name: 'Rouge Feu / Vert Feuille', gen: 3, region: 'Kanto' },
  { id: 'diamond-pearl', name: 'Diamant / Perle', gen: 4, region: 'Sinnoh' },
  { id: 'platinum', name: 'Platine', gen: 4, region: 'Sinnoh' },
  { id: 'heartgold-soulsilver', name: 'HeartGold / SoulSilver', gen: 4, region: 'Johto' },
  { id: 'black-white', name: 'Noir / Blanc', gen: 5, region: 'Unys' },
  { id: 'black-2-white-2', name: 'Noir 2 / Blanc 2', gen: 5, region: 'Unys' },
  { id: 'x-y', name: 'X / Y', gen: 6, region: 'Kalos' },
  { id: 'omega-ruby-alpha-sapphire', name: 'Rubis Oméga / Saphir Alpha', gen: 6, region: 'Hoenn' },
  { id: 'sun-moon', name: 'Soleil / Lune', gen: 7, region: 'Alola' },
  { id: 'ultra-sun-ultra-moon', name: 'Ultra-Soleil / Ultra-Lune', gen: 7, region: 'Alola' },
  { id: 'lets-go-pikachu-lets-go-eevee', name: "Let's Go Pikachu / Évoli", gen: 7, region: 'Kanto' },
  { id: 'sword-shield', name: 'Épée / Bouclier', gen: 8, region: 'Galar', dlc: ['Isolarmure', 'Couronneige'] },
  { id: 'brilliant-diamond-shining-pearl', name: 'Diamant Étincelant / Perle Scintillante', gen: 8, region: 'Sinnoh' },
  { id: 'legends-arceus', name: 'Légendes Pokémon : Arceus', gen: 8, region: 'Hisui' },
  { id: 'scarlet-violet', name: 'Écarlate / Violet', gen: 9, region: 'Paldea', dlc: ['Le Masque Turquoise', 'Le Disque Indigo'] },
  { id: 'legends-za', name: 'Légendes Pokémon : Z-A', gen: 9, region: 'Kalos', dlc: ['Mega Dimension'] },

  { id: 'colosseum', name: 'Pokémon Colosseum', gen: 3, region: 'Orre', spinOff: true },
  { id: 'xd', name: 'Pokémon XD : Le Souffle des Ténèbres', gen: 3, region: 'Orre', spinOff: true },
  { id: 'go', name: 'Pokémon GO', gen: 0, region: '—', spinOff: true },
  { id: 'champions', name: 'Pokémon Champions', gen: 0, region: '—', spinOff: true },
]

export const MAIN_GAMES = GAMES.filter((g) => !g.spinOff)
export const SPINOFF_GAMES = GAMES.filter((g) => g.spinOff)

export function getGame(id: string): Game | undefined {
  return GAMES.find((g) => g.id === id)
}

export function gamesByGeneration(): [number, Game[]][] {
  const map = new Map<number, Game[]>()
  for (const g of MAIN_GAMES) {
    if (!map.has(g.gen)) map.set(g.gen, [])
    map.get(g.gen)!.push(g)
  }
  return [...map.entries()]
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX']
export const genLabel = (gen: number) => `Génération ${ROMAN[gen] ?? gen}`
export const genShort = (gen: number) => ROMAN[gen] ?? String(gen)
