import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { db } from '../db/db'

export type Settings = {
  /** 'all' ou identifiant d'un jeu (voir data/games.ts) */
  gameId: string
  /** Version précise du jeu (clé PokéAPI, ex. « silver ») ; vide = la première */
  version: string
  includeDlc: boolean
  ballAnimations: boolean
  clickSound: boolean
  showEnglish: boolean
  /** Bascule globale : artworks et sprites en version shiny */
  shinyAll: boolean
  showSpinOffs: boolean
  listView: 'grid' | 'list'
  theme: 'dark' | 'light' | 'auto'
  /** Jeu choisi à l'ouverture : 'last' = le dernier utilisé */
  defaultGame: string
}

export const DEFAULT_SETTINGS: Settings = {
  gameId: 'all',
  version: '',
  includeDlc: true,
  ballAnimations: true,
  clickSound: true,
  showEnglish: true,
  shinyAll: false,
  showSpinOffs: true,
  listView: 'grid',
  theme: 'dark',
  defaultGame: 'last',
}

type Ctx = {
  settings: Settings
  ready: boolean
  update: <K extends keyof Settings>(key: K, value: Settings[K]) => void
}

const SettingsContext = createContext<Ctx | null>(null)

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    db.settings
      .toArray()
      .then((rows) => {
        const loaded: Partial<Settings> = {}
        for (const row of rows) {
          if (row.key in DEFAULT_SETTINGS) (loaded as Record<string, unknown>)[row.key] = row.value
        }
        // Jeu par défaut : appliqué une fois, à l'ouverture
        if (loaded.defaultGame && loaded.defaultGame !== 'last') {
          loaded.gameId = loaded.defaultGame
          loaded.version = ''
        }
        setSettings((s) => ({ ...s, ...loaded }))
      })
      .catch(() => {
        /* IndexedDB indisponible : valeurs par défaut */
      })
      .finally(() => setReady(true))
  }, [])

  const update = useCallback<Ctx['update']>((key, value) => {
    setSettings((s) => ({ ...s, [key]: value }))
    void db.settings.put({ key, value }).catch(() => {})
    if (key === 'ballAnimations' || key === 'clickSound') {
      // Copie synchrone : nécessaire avant le chargement d'IndexedDB (animation d'ouverture)
      try {
        localStorage.setItem(`pokedex.${key}`, JSON.stringify(value))
      } catch {
        /* stockage indisponible */
      }
    }
  }, [])

  const value = useMemo(() => ({ settings, ready, update }), [settings, ready, update])
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>
}

export function useSettings() {
  const ctx = useContext(SettingsContext)
  if (!ctx) throw new Error('useSettings doit être utilisé dans SettingsProvider')
  return ctx
}

/** Lecture synchrone d'un réglage copié dans localStorage (utilisé au lancement). */
export function readBootSetting(key: 'ballAnimations' | 'clickSound'): boolean {
  try {
    const raw = localStorage.getItem(`pokedex.${key}`)
    return raw === null ? DEFAULT_SETTINGS[key] : JSON.parse(raw) === true
  } catch {
    return DEFAULT_SETTINGS[key]
  }
}

/** Applique le thème (clair, sombre, automatique) à la page. */
export function useThemeEffect(theme: Settings['theme']) {
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: light)')
    const apply = () => {
      const light = theme === 'light' || (theme === 'auto' && mq.matches)
      document.documentElement.dataset.theme = light ? 'light' : 'dark'
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', light ? '#eef0f5' : '#000000')
      document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', light ? 'light' : 'dark')
    }
    apply()
    mq.addEventListener('change', apply)
    return () => mq.removeEventListener('change', apply)
  }, [theme])
}
