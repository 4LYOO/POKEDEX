import { useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { readBootSetting, SettingsProvider, useSettings } from './state/settings'
import { BallTransitionProvider } from './components/BallTransition'
import { SplashScreen } from './components/SplashScreen'
import { Header } from './components/Header'
import { TabBar } from './components/TabBar'
import { prefersReducedMotion } from './hooks/useReducedMotion'
import { unlockAudio } from './audio/click'
import { PokedexPage } from './pages/PokedexPage'
import { MockFichePage } from './pages/MockFichePage'
import { TeamsPage } from './pages/TeamsPage'
import { TrackerPage } from './pages/TrackerPage'
import { TypesPage } from './pages/TypesPage'
import { MorePage } from './pages/MorePage'
import { SettingsPage } from './pages/SettingsPage'
import layout from './components/layout.module.css'

function Shell() {
  const { ready } = useSettings()
  // Lancement à froid uniquement : l'état React survit au passage en arrière-plan.
  const [splash, setSplash] = useState(() => readBootSetting('ballAnimations') && !prefersReducedMotion())
  const [splashKey, setSplashKey] = useState(0)

  useEffect(() => {
    // Les navigateurs exigent un geste de l'utilisateur pour activer le son.
    const unlock = () => unlockAudio()
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  return (
    <>
      <div className="app-backdrop" aria-hidden />
      <Header />
      <main className={layout.main} aria-busy={!ready}>
        <Routes>
          <Route path="/" element={<Navigate to="/pokedex" replace />} />
          <Route path="/pokedex" element={<PokedexPage />} />
          <Route path="/pokedex/maquette/:id" element={<MockFichePage />} />
          <Route path="/equipes" element={<TeamsPage />} />
          <Route path="/suivi" element={<TrackerPage />} />
          <Route path="/types" element={<TypesPage />} />
          <Route path="/plus" element={<MorePage />} />
          <Route
            path="/plus/reglages"
            element={
              <SettingsPage
                onReplaySplash={() => {
                  setSplashKey((k) => k + 1)
                  setSplash(true)
                }}
              />
            }
          />
          <Route path="*" element={<Navigate to="/pokedex" replace />} />
        </Routes>
      </main>
      <TabBar />
      {splash && (
        <SplashScreen
          key={splashKey}
          ready={ready}
          sound={readBootSetting('clickSound')}
          onDone={() => setSplash(false)}
        />
      )}
    </>
  )
}

export function App() {
  return (
    <SettingsProvider>
      <HashRouter>
        <BallTransitionProvider>
          <Shell />
        </BallTransitionProvider>
      </HashRouter>
    </SettingsProvider>
  )
}
