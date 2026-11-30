import Dexie, { type Table } from 'dexie'
import type { Team } from '../team/model'

/** Suivi de capture : une ligne par jeu et par espèce. */
export type CaptureStatus = 'seen' | 'caught' | 'shiny'
export type CaptureRow = { key: string; gameKey: string; speciesId: number; status: CaptureStatus; updatedAt: number }
/** Favori : Pokémon (variété) ou attaque. */
export type FavoriteRow = { key: string; kind: 'pokemon' | 'move'; id: number; createdAt: number }

/** Combat de Pokémon Champions noté par le joueur (journal personnel). */
export type MatchRow = {
  id: string
  date: number
  format: 'doubles' | 'singles'
  result: 'win' | 'loss'
  teamId: string | null
  /** Pokémon amenés au combat (identifiants Pokémon) */
  brought: number[]
  /** Pokémon de l'adversaire (aperçu d'équipe) */
  opponents: number[]
  /** Type de combat : classé, tournoi, amical */
  kind: 'ranked' | 'tournament' | 'casual'
  note: string
}

/** Paire clé/valeur pour les réglages. */
export type SettingRow = { key: string; value: unknown }

/**
 * Base locale (IndexedDB). Aucune donnée ne quitte l'appareil.
 * v1 : réglages · v2 : équipes · v3 : suivi de capture et favoris · v4 : journal de combats Champions.
 */
class PokedexDB extends Dexie {
  settings!: Table<SettingRow, string>
  teams!: Table<Team, string>
  captures!: Table<CaptureRow, string>
  favorites!: Table<FavoriteRow, string>
  matches!: Table<MatchRow, string>

  constructor() {
    super('pokedex')
    this.version(1).stores({ settings: 'key' })
    this.version(2).stores({ settings: 'key', teams: 'id, order, gameKey, updatedAt' })
    this.version(3).stores({
      settings: 'key',
      teams: 'id, order, gameKey, updatedAt',
      captures: 'key, gameKey, speciesId',
      favorites: 'key, kind',
    })
    this.version(4).stores({
      settings: 'key',
      teams: 'id, order, gameKey, updatedAt',
      captures: 'key, gameKey, speciesId',
      favorites: 'key, kind',
      matches: 'id, date, format, teamId',
    })
  }
}

export const db = new PokedexDB()
