import { useLiveQuery } from 'dexie-react-hooks'
import { db, type CaptureStatus } from '../db/db'

const captureKey = (gameKey: string, speciesId: number) => `${gameKey}:${speciesId}`

/**
 * Statuts de capture d'un jeu (espèce → statut). Avec « Tous les jeux » : le meilleur statut
 * obtenu dans n'importe quel jeu (shiny > capturé > vu).
 */
export function useCaptures(gameKey: string | null): Map<number, CaptureStatus> | undefined {
  return useLiveQuery(async () => {
    const rows = gameKey ? await db.captures.where('gameKey').equals(gameKey).toArray() : await db.captures.toArray()
    const rank: Record<CaptureStatus, number> = { seen: 1, caught: 2, shiny: 3 }
    const map = new Map<number, CaptureStatus>()
    for (const r of rows) {
      const prev = map.get(r.speciesId)
      if (!prev || rank[r.status] > rank[prev]) map.set(r.speciesId, r.status)
    }
    return map
  }, [gameKey])
}

export async function setCapture(gameKey: string, speciesId: number, status: CaptureStatus | null) {
  const key = captureKey(gameKey, speciesId)
  if (status === null) await db.captures.delete(key)
  else await db.captures.put({ key, gameKey, speciesId, status, updatedAt: Date.now() })
}

/** Ordre de la saisie rapide : rien → vu → capturé → capturé shiny → rien. */
export function nextStatus(s: CaptureStatus | undefined): CaptureStatus | null {
  return s === undefined ? 'seen' : s === 'seen' ? 'caught' : s === 'caught' ? 'shiny' : null
}

export const CAPTURE_LABELS: Record<CaptureStatus, string> = { seen: 'Vu', caught: 'Capturé', shiny: 'Capturé shiny' }

/** Favoris d'un type (ensemble d'identifiants). */
export function useFavorites(kind: 'pokemon' | 'move'): Set<number> | undefined {
  return useLiveQuery(async () => new Set((await db.favorites.where('kind').equals(kind).toArray()).map((f) => f.id)), [kind])
}

export async function toggleFavorite(kind: 'pokemon' | 'move', id: number) {
  const key = `${kind}:${id}`
  if (await db.favorites.get(key)) await db.favorites.delete(key)
  else await db.favorites.put({ key, kind, id, createdAt: Date.now() })
}
