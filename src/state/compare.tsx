import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'

const KEY = 'pokedex.compare'
export const COMPARE_MAX = 3

type Ctx = { ids: number[]; toggle: (id: number) => void; remove: (id: number) => void; clear: () => void; set: (ids: number[]) => void }
const CompareContext = createContext<Ctx>({ ids: [], toggle: () => {}, remove: () => {}, clear: () => {}, set: () => {} })

/** Sélection du comparateur (2 ou 3 Pokémon), conservée localement. */
export function CompareProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<number[]>(() => {
    try {
      return (JSON.parse(localStorage.getItem(KEY) ?? '[]') as number[]).slice(0, COMPARE_MAX)
    } catch {
      return []
    }
  })
  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(ids))
    } catch {
      /* stockage indisponible */
    }
  }, [ids])
  // Au-delà de 3, le plus ancien est remplacé
  const toggle = useCallback((id: number) => setIds((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(-COMPARE_MAX))), [])
  const remove = useCallback((id: number) => setIds((l) => l.filter((x) => x !== id)), [])
  const clear = useCallback(() => setIds([]), [])
  const set = useCallback((next: number[]) => setIds(next.slice(0, COMPARE_MAX)), [])
  return <CompareContext.Provider value={{ ids, toggle, remove, clear, set }}>{children}</CompareContext.Provider>
}

export const useCompare = () => useContext(CompareContext)
