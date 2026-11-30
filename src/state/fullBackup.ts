import { db } from '../db/db'

const FORMAT = 'pokedex-sauvegarde'
const VERSION = 1
const COMPARE_KEY = 'pokedex.compare'

/** Sauvegarde complète des données personnelles dans un fichier JSON local (rien n'est envoyé). */
export async function exportAll() {
  const [settings, teams, captures, favorites, matches] = await Promise.all([
    db.settings.toArray(),
    db.teams.toArray(),
    db.captures.toArray(),
    db.favorites.toArray(),
    db.matches.toArray(),
  ])
  const data = {
    format: FORMAT,
    version: VERSION,
    exportedAt: new Date().toISOString(),
    settings,
    teams,
    captures,
    favorites,
    matches,
    compare: JSON.parse(localStorage.getItem(COMPARE_KEY) ?? '[]'),
  }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `pokedex-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return { teams: teams.length, captures: captures.length, favorites: favorites.length }
}

export type BackupSummary = { teams: number; captures: number; favorites: number; exportedAt: string }

type BackupFile = {
  format: string
  version: number
  exportedAt: string
  settings: unknown[]
  teams: unknown[]
  captures: unknown[]
  favorites: unknown[]
  /** Journal de combats Champions (absent des sauvegardes antérieures) */
  matches?: unknown[]
  compare?: number[]
}

/** Lit et vérifie un fichier de sauvegarde (sans rien modifier). */
export async function readBackup(file: File): Promise<{ data: BackupFile; summary: BackupSummary }> {
  let data: BackupFile
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error('Ce fichier n’est pas un fichier JSON valide.')
  }
  if (data?.format !== FORMAT) throw new Error('Ce fichier n’est pas une sauvegarde complète du Pokédex.')
  for (const k of ['settings', 'teams', 'captures', 'favorites'] as const) if (!Array.isArray(data[k])) throw new Error('Sauvegarde incomplète ou abîmée.')
  return { data, summary: { teams: data.teams.length, captures: data.captures.length, favorites: data.favorites.length, exportedAt: data.exportedAt } }
}

/** Remplace toutes les données personnelles par celles de la sauvegarde. */
export async function restoreAll(data: BackupFile) {
  await db.transaction('rw', [db.settings, db.teams, db.captures, db.favorites, db.matches], async () => {
    await Promise.all([db.settings.clear(), db.teams.clear(), db.captures.clear(), db.favorites.clear(), db.matches.clear()])
    await db.settings.bulkPut(data.settings as never[])
    await db.teams.bulkPut(data.teams as never[])
    await db.captures.bulkPut(data.captures as never[])
    await db.favorites.bulkPut(data.favorites as never[])
    await db.matches.bulkPut((data.matches ?? []) as never[])
  })
  localStorage.setItem(COMPARE_KEY, JSON.stringify(data.compare ?? []))
  // Réglages lus au lancement (animations, son)
  for (const row of data.settings as { key: string; value: unknown }[])
    if (row.key === 'ballAnimations' || row.key === 'clickSound') localStorage.setItem(`pokedex.${row.key}`, JSON.stringify(row.value))
}
