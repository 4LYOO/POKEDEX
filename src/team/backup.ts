import { db } from '../db/db'
import { DEFAULT_CONSTRAINTS, uid, type Team } from './model'

const FORMAT = 'pokedex-equipes'
const VERSION = 1

/** Fichier de sauvegarde de toutes les équipes (téléchargé localement, rien n'est envoyé). */
export async function exportTeamsFile(): Promise<{ count: number }> {
  const teams = await db.teams.orderBy('order').toArray()
  const blob = new Blob([JSON.stringify({ format: FORMAT, version: VERSION, exportedAt: new Date().toISOString(), teams }, null, 2)], {
    type: 'application/json',
  })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `pokedex-equipes-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
  return { count: teams.length }
}

/** Vérifie et ajoute les équipes d'un fichier (sans écraser les équipes existantes). */
export async function importTeamsFile(file: File): Promise<{ added: number }> {
  let data: unknown
  try {
    data = JSON.parse(await file.text())
  } catch {
    throw new Error('Ce fichier n’est pas un fichier JSON valide.')
  }
  const d = data as { format?: string; teams?: unknown }
  if (d?.format !== FORMAT || !Array.isArray(d.teams)) throw new Error('Ce fichier n’est pas une sauvegarde d’équipes du Pokédex.')
  const valid = (d.teams as Team[]).filter((t) => t && typeof t.name === 'string' && typeof t.gameKey === 'string' && Array.isArray(t.members))
  const last = await db.teams.orderBy('order').last()
  let order = (last?.order ?? 0) + 1
  const existing = new Set((await db.teams.toArray()).map((t) => t.id))
  await db.transaction('rw', db.teams, async () => {
    for (const t of valid) {
      await db.teams.add({
        ...t,
        id: existing.has(t.id) ? uid() : t.id,
        name: existing.has(t.id) ? `${t.name} (importée)` : t.name,
        tags: Array.isArray(t.tags) ? t.tags : [],
        constraints: { ...DEFAULT_CONSTRAINTS, ...(t.constraints ?? {}) },
        order: order++,
        members: t.members.slice(0, 6).map((m) => ({ ...m, uid: m.uid ?? uid() })),
        updatedAt: Date.now(),
      })
    }
  })
  return { added: valid.length }
}
