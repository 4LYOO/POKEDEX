import { useEffect, useState } from 'react'
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { readBootSetting, SettingsProvider, useSettings, useThemeEffect } from './state/settings'
import { DataProvider, useData } from './data/store'
import { UpdateProvider } from './state/update'
import { UpdateToast } from './components/UpdateToast'
import { BallTransitionProvider } from './components/BallTransition'
import { PokedexSplash } from './components/PokedexSplash'
import { Header } from './components/Header'
import { TabBar } from './components/TabBar'
import { prefersReducedMotion } from './hooks/useReducedMotion'
import { unlockAudio } from './audio/click'
import { PokedexPage } from './pages/PokedexPage'
import { PokemonPage } from './pages/PokemonPage'
import { ListStateProvider } from './state/listState'
import { TeamsPage } from './pages/TeamsPage'
import { TeamPage } from './pages/TeamPage'
import { TeamPickerPage } from './pages/TeamPickerPage'
import { MemberPage } from './pages/MemberPage'
import { UndoProvider } from './state/undo'
import { TrackerGamePage, TrackerPage } from './pages/TrackerPage'
import { TypesPage } from './pages/TypesPage'
import { ChampionsRulesPage } from './pages/ChampionsRulesPage'
import { ChampionsHub } from './pages/champions/ChampionsHub'
import { ChampionsTeamsPage } from './pages/champions/ChampionsTeamsPage'
import { TierListPage } from './pages/champions/TierListPage'
import { MetaPage, TournamentPage } from './pages/champions/MetaPage'
import { MetaPokemonPage } from './pages/champions/MetaPokemonPage'
import { StatsPage } from './pages/champions/StatsPage'
import { ItemsWorldPage } from './pages/world/ItemsWorldPage'
import { TrainersPage } from './pages/world/TrainersPage'
import { MapPage } from './pages/world/MapPage'
import { TypeDetailPage } from './pages/TypeDetailPage'
import { MorePage } from './pages/MorePage'
import { ComparePage } from './pages/ComparePage'
import { AbilitiesIndexPage, AbilityDetailPage, FavoritesPage, ItemDetailPage, ItemsIndexPage, MoveDetailPage, MovesIndexPage } from './pages/IndexPages'
import { CompareProvider } from './state/compare'
import { SettingsPage } from './pages/SettingsPage'
import layout from './components/layout.module.css'
import { BallCurtain } from './components/balls/BallCurtain'
import { Ball, BALL_KINDS, type BallKind } from './components/balls/Ball'
import { useParams } from 'react-router-dom'

/** Page de contrôle visuel, uniquement en développement */
function DevBall() {
  const { kind } = useParams()
  // « all » : planche de toutes les Balls en icônes (comparaison avec les dessins officiels)
  if (kind === 'all')
    return (
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, padding: 12, position: 'relative', zIndex: 5 }}>
        {BALL_KINDS.map((k) => (
          <div key={k} data-ball={k} style={{ textAlign: 'center', fontSize: 11 }}>
            <Ball kind={k} size={110} />
            <div>{k}</div>
          </div>
        ))}
      </div>
    )
  return <BallCurtain kind={kind as BallKind} phase="closed" />
}

function Shell() {
  const { ready: settingsReady, settings } = useSettings()
  useThemeEffect(settings.theme)
  const { core, error } = useData()
  // L'ouverture du Pokédex attend les réglages et les données (ou une erreur, affichée ensuite).
  // Sécurité : elle ne reste jamais bloquée plus de 6 s (la page affiche alors son propre chargement).
  const [timedOut, setTimedOut] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setTimedOut(true), 6000)
    return () => clearTimeout(t)
  }, [])
  const ready = timedOut || (settingsReady && (!!core || !!error))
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
      <div className="app-grid" aria-hidden />
      <div className="app-scan" aria-hidden />
      <Header />
      <main className={layout.main} aria-busy={!ready}>
        <Routes>
          <Route path="/" element={<Navigate to="/pokedex" replace />} />
          <Route path="/pokedex" element={<PokedexPage />} />
          <Route path="/pokemon/:id" element={<PokemonPage />} />
          <Route path="/equipes" element={<TeamsPage />} />
          <Route path="/equipes/:id" element={<TeamPage />} />
          <Route path="/equipes/:id/choisir/:index" element={<TeamPickerPage />} />
          <Route path="/equipes/:id/membre/:index" element={<MemberPage />} />
          <Route path="/suivi" element={<TrackerPage />} />
          <Route path="/suivi/:game" element={<TrackerGamePage />} />
          <Route path="/champions" element={<ChampionsHub />} />
          <Route path="/champions/equipes" element={<ChampionsTeamsPage />} />
          <Route path="/champions/tier-list" element={<TierListPage />} />
          <Route path="/champions/meta" element={<MetaPage />} />
          <Route path="/champions/tournois/:id" element={<TournamentPage />} />
          <Route path="/champions/pokemon/:id" element={<MetaPokemonPage />} />
          <Route path="/champions/stats" element={<StatsPage />} />
          <Route path="/champions/reglement" element={<ChampionsRulesPage />} />
          <Route path="/champions/autorises" element={<ChampionsRulesPage mode="roster" />} />
          <Route path="/types" element={<TypesPage />} />
          <Route path="/monde/objets" element={<ItemsWorldPage />} />
          <Route path="/monde/dresseurs" element={<TrainersPage />} />
          <Route path="/monde/carte" element={<MapPage />} />
          <Route path="/types/:key" element={<TypeDetailPage />} />
          <Route path="/plus" element={<MorePage />} />
          <Route path="/comparer" element={<ComparePage />} />
          <Route path="/index/attaques" element={<MovesIndexPage />} />
          <Route path="/index/attaques/:id" element={<MoveDetailPage />} />
          <Route path="/index/talents" element={<AbilitiesIndexPage />} />
          <Route path="/index/talents/:id" element={<AbilityDetailPage />} />
          <Route path="/index/objets" element={<ItemsIndexPage />} />
          <Route path="/index/objets/:id" element={<ItemDetailPage />} />
          <Route path="/favoris" element={<FavoritesPage />} />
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
          {import.meta.env.DEV && <Route path="/dev/ball/:kind" element={<DevBall />} />}
          <Route path="*" element={<Navigate to="/pokedex" replace />} />
        </Routes>
      </main>
      <TabBar />
      <UpdateToast />
      {splash && (
        <PokedexSplash
          key={splashKey}
          ready={ready}
          species={core?.species.length}
          sound={readBootSetting('clickSound')}
          onDone={() => setSplash(false)}
        />
      )}
    </>
  )
}

export function App() {
  return (
    <UpdateProvider>
    <SettingsProvider>
      <DataProvider>
      <HashRouter>
        <ListStateProvider>
          <BallTransitionProvider>
            <UndoProvider>
              <CompareProvider>
                <Shell />
              </CompareProvider>
            </UndoProvider>
          </BallTransitionProvider>
        </ListStateProvider>
      </HashRouter>
      </DataProvider>
    </SettingsProvider>
    </UpdateProvider>
  )
}
