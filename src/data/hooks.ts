import { useEffect, useMemo, useState } from 'react'
import { useSettings } from '../state/settings'
import { buildEntries, type Entry } from './filter'
import { gameContext, type GameContext } from './games'
import { loadData, useData } from './store'

/** Contexte du jeu sélectionné (génération, Pokédex, DLC). */
export function useGameContext(): GameContext | null {
  const { core } = useData()
  const { settings } = useSettings()
  return useMemo(() => (core ? gameContext(core, settings.gameId, settings.includeDlc) : null), [core, settings.gameId, settings.includeDlc])
}

let entriesCache: { core: unknown; entries: Entry[] } | null = null
/** Index des variétés (calculé une seule fois). */
export function useEntries(): Entry[] {
  const { core } = useData()
  return useMemo(() => {
    if (!core) return []
    if (entriesCache?.core !== core) entriesCache = { core, entries: buildEntries(core) }
    return entriesCache.entries
  }, [core])
}

export type Learnset = { m: Record<number, string>; p: Record<number, [number, number, number?][]> }

/** Learnsets des jeux du contexte (le jeu de base pour un DLC). */
export function useLearnsets(keys: string[]): { data: Learnset[] | null; error: boolean } {
  const [state, setState] = useState<{ data: Learnset[] | null; error: boolean }>({ data: null, error: false })
  const key = keys.join(',')
  useEffect(() => {
    if (!key) {
      setState({ data: [], error: false })
      return
    }
    let alive = true
    setState({ data: null, error: false })
    Promise.all(key.split(',').map((k) => loadData<Learnset>(`learnsets/${k}.json`)))
      .then((data) => alive && setState({ data, error: false }))
      .catch(() => alive && setState({ data: [], error: true }))
    return () => {
      alive = false
    }
  }, [key])
  return state
}

/** Pokémon capables d'apprendre une attaque dans le jeu (null si pas de filtre ou pas encore chargé). */
export function useMoveLearners(moveId: number | null, ctx: GameContext | null): Set<number> | null {
  const { data } = useLearnsets(moveId !== null && ctx?.game ? ctx.learnsetKeys : [])
  return useMemo(() => {
    if (moveId === null || !data) return null
    const set = new Set<number>()
    for (const ls of data) for (const [pid, list] of Object.entries(ls.p)) if (list.some(([m]) => m === moveId)) set.add(Number(pid))
    return set
  }, [moveId, data])
}

export type MoveIndexEntry = { id: number; n: { fr: string; en: string }; t: number; c?: number; p?: number }

/** Index des attaques (noms, type…), chargé à la demande. */
export function useMovesIndex(enabled: boolean): MoveIndexEntry[] | null {
  const [moves, setMoves] = useState<MoveIndexEntry[] | null>(null)
  useEffect(() => {
    if (enabled && !moves) loadData<MoveIndexEntry[]>('moves.json').then(setMoves).catch(() => setMoves([]))
  }, [enabled, moves])
  return moves
}

/** Fichier de données chargé à la demande (null = pas encore chargé ; undefined en cas d'échec). */
export function useDataFile<T>(file: string | null): T | null | undefined {
  const [state, setState] = useState<{ file: string | null; data: T | null | undefined }>({ file: null, data: null })
  useEffect(() => {
    if (!file) return
    let alive = true
    loadData<T>(file)
      .then((data) => alive && setState({ file, data }))
      .catch(() => alive && setState({ file, data: undefined }))
    return () => {
      alive = false
    }
  }, [file])
  return state.file === file ? state.data : null
}
