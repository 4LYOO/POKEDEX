import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { DEFAULT_FILTERS, DEFAULT_SORT, type Filters, type Sort } from '../data/filter'

type Ctx = {
  filters: Filters
  sort: Sort
  setFilters: (patch: Partial<Filters>) => void
  setSort: (sort: Sort) => void
  resetFilters: () => void
  /** Position de défilement mémorisée au départ vers une fiche */
  scroll: React.MutableRefObject<number>
  /** Ordre de la liste affichée (pour passer au Pokémon précédent / suivant sur la fiche) */
  order: React.MutableRefObject<number[]>
}

const ListContext = createContext<Ctx | null>(null)

/** État de la liste, conservé pendant la navigation (fiche puis retour). */
export function ListStateProvider({ children }: { children: ReactNode }) {
  const [filters, setAll] = useState<Filters>(DEFAULT_FILTERS)
  const [sort, setSort] = useState<Sort>(DEFAULT_SORT)
  const scroll = useRef(0)
  const order = useRef<number[]>([])
  const setFilters = useCallback((patch: Partial<Filters>) => setAll((f) => ({ ...f, ...patch })), [])
  // La recherche est conservée : seuls les filtres sont réinitialisés
  const resetFilters = useCallback(() => setAll((f) => ({ ...DEFAULT_FILTERS, query: f.query })), [])
  const value = useMemo(
    () => ({ filters, sort, setFilters, setSort, resetFilters, scroll, order }),
    [filters, sort, setFilters, resetFilters],
  )
  return <ListContext.Provider value={value}>{children}</ListContext.Provider>
}

export function useListState() {
  const ctx = useContext(ListContext)
  if (!ctx) throw new Error('useListState doit être utilisé dans ListStateProvider')
  return ctx
}
