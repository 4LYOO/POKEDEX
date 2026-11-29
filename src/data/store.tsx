import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Core } from './schema'

const BASE = import.meta.env.BASE_URL

export const dataUrl = (file: string) => `${BASE}data/${file}`
export const imageUrl = (kind: 'thumb' | 'art' | 'shiny', pokemonId: number) => `${BASE}img/${kind}/${pokemonId}.webp`

let corePromise: Promise<Core> | null = null

/** Données principales (liste, fiches, jeux, types), chargées une seule fois. */
export function loadCore(): Promise<Core> {
  corePromise ??= fetch(dataUrl('core.json')).then((r) => {
    if (!r.ok) throw new Error(`Données indisponibles (${r.status})`)
    return r.json() as Promise<Core>
  })
  return corePromise
}

/** Fichiers chargés à la demande (learnsets, lieux, descriptions…), mis en cache. */
const lazy = new Map<string, Promise<unknown>>()
export function loadData<T>(file: string): Promise<T> {
  if (!lazy.has(file)) lazy.set(file, fetch(dataUrl(file)).then((r) => (r.ok ? r.json() : Promise.reject(new Error(file)))))
  return lazy.get(file) as Promise<T>
}

type State = { core: Core | null; error: string | null }
const DataContext = createContext<State>({ core: null, error: null })

export function DataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ core: null, error: null })
  useEffect(() => {
    loadCore()
      .then((core) => setState({ core, error: null }))
      .catch((e: Error) => setState({ core: null, error: e.message }))
  }, [])
  return <DataContext.Provider value={state}>{children}</DataContext.Provider>
}

export function useData() {
  return useContext(DataContext)
}
