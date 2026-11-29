import Dexie, { type Table } from 'dexie'

/** Paire clé/valeur pour les réglages. */
export type SettingRow = { key: string; value: unknown }

/**
 * Base locale (IndexedDB). Aucune donnée ne quitte l'appareil.
 * Les tables équipes, captures et favoris arriveront aux étapes suivantes.
 */
class PokedexDB extends Dexie {
  settings!: Table<SettingRow, string>

  constructor() {
    super('pokedex')
    this.version(1).stores({
      settings: 'key',
    })
  }
}

export const db = new PokedexDB()
