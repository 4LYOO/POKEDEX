import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { registerSW } from 'virtual:pwa-register'

export type UpdateStatus = 'idle' | 'checking' | 'downloading' | 'ready' | 'uptodate' | 'offline' | 'unavailable'

type Ctx = {
  status: UpdateStatus
  /** Recherche manuelle d'une mise à jour (réglages) */
  check: () => void
  /** Installe la nouvelle version et recharge l'appli */
  apply: () => void
}

const UpdateContext = createContext<Ctx>({ status: 'unavailable', check: () => {}, apply: () => {} })

// Une mise à jour trouvée pendant l'ouverture est appliquée tout de suite (rien n'est encore utilisé)
const SILENT_WINDOW_MS = 8000
const CHECK_INTERVAL_MS = 30 * 60 * 1000

/**
 * Mises à jour de l'appli installée (PWA).
 * Sur iPhone, l'appli est rarement relancée : on vérifie au retour au premier plan et régulièrement,
 * puis on propose la nouvelle version au lieu de rester bloqué sur l'ancienne.
 */
export function UpdateProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<UpdateStatus>(import.meta.env.PROD && 'serviceWorker' in navigator ? 'idle' : 'unavailable')
  const updateSW = useRef<((reload?: boolean) => Promise<void>) | null>(null)
  const registration = useRef<ServiceWorkerRegistration | null>(null)
  const applyRef = useRef<() => void>(() => {})

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const start = Date.now()
    updateSW.current = registerSW({
      immediate: true,
      onNeedRefresh() {
        if (Date.now() - start < SILENT_WINDOW_MS) applyRef.current()
        else setStatus('ready')
      },
      onRegisteredSW(_url, r) {
        if (!r) return
        registration.current = r
        const check = () => {
          if (navigator.onLine) r.update().catch(() => {})
        }
        document.addEventListener('visibilitychange', () => {
          if (document.visibilityState === 'visible') check()
        })
        window.setInterval(check, CHECK_INTERVAL_MS)
      },
    })
  }, [])

  const check = useCallback(() => {
    const r = registration.current
    if (!r) return setStatus('unavailable')
    if (!navigator.onLine) return setStatus('offline')
    setStatus('checking')
    r.update()
      .then(() => {
        if (r.waiting) setStatus('ready')
        else if (r.installing) {
          setStatus('downloading')
          r.installing.addEventListener('statechange', () => {
            if (r.waiting) setStatus('ready')
          })
        } else setStatus('uptodate')
      })
      .catch(() => setStatus('offline'))
  }, [])

  const apply = useCallback(() => {
    const waiting = registration.current?.waiting
    if (!waiting) {
      window.location.reload()
      return
    }
    let reloaded = false
    const reload = () => {
      if (reloaded) return
      reloaded = true
      window.location.reload()
    }
    // Le nouveau service worker prend la main, puis l'appli se recharge sur la nouvelle version
    navigator.serviceWorker.addEventListener('controllerchange', reload, { once: true })
    waiting.postMessage({ type: 'SKIP_WAITING' })
    window.setTimeout(reload, 3000)
  }, [])

  applyRef.current = apply

  return <UpdateContext.Provider value={{ status, check, apply }}>{children}</UpdateContext.Provider>
}

export const useUpdate = () => useContext(UpdateContext)
