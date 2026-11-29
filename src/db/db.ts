import Dexie, { type Table } from 'dexie'
import type { Team } from '../team/model'

/** Paire clé/valeur pour les réglages. */
export type SettingRow = { key: string; value: unknown }

/**
 * Base locale (IndexedDB). Aucune donnée ne quitte l'appareil.
 * v1 : réglages · v2 : équipes.
 */
class PokedexDB extends Dexie {
  settings!: Table<SettingRow, string>
  teams!: Table<Team, string>

  constructor() {
    super('pokedex')
    this.version(1).stores({ settings: 'key' })
    this.version(2).stores({ settings: 'key', teams: 'id, order, gameKey, updatedAt' })
  }
}

export const db = new PokedexDB()
