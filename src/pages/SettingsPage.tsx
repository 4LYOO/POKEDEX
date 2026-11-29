import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useSettings } from '../state/settings'
import { useReducedMotion } from '../hooks/useReducedMotion'
import { Ball, BALL_KINDS, BALL_NAMES, type BallKind } from '../components/balls/Ball'
import { Toggle } from '../components/ui/Toggle'
import { IconBack } from '../components/icons'
import { playClick, unlockAudio } from '../audio/click'
import { useBallTransition } from '../components/BallTransition'
import { DataReport } from '../components/DataReport'
import { useData } from '../data/store'
import { PageTitle } from '../components/ui/PageTitle'
import styles from './pages.module.css'

export function SettingsPage({ onReplaySplash }: { onReplaySplash: () => void }) {
  const { settings, update } = useSettings()
  const reduced = useReducedMotion()
  const navigate = useNavigate()
  const ballTransition = useBallTransition()
  const { core } = useData()
  const [shaking, setShaking] = useState<BallKind | null>(null)

  return (
    <>
      <button className={`glass ${styles.iconButton}`} onClick={() => navigate(-1)} aria-label="Retour">
        <IconBack />
      </button>
      <PageTitle code="05.1">Réglages</PageTitle>

      <h2 className={styles.sectionTitle}>Affichage</h2>
      <div className={`glass hud ${styles.group}`}>
        <Toggle
          label="Afficher les noms anglais"
          description="En secondaire, plus petit et grisé"
          checked={settings.showEnglish}
          onChange={(v) => update('showEnglish', v)}
        />
        <Toggle
          label="Afficher « Autres jeux »"
          description="Hors-séries dans le sélecteur de jeu"
          checked={settings.showSpinOffs}
          onChange={(v) => update('showSpinOffs', v)}
        />
      </div>

      <h2 className={styles.sectionTitle}>Animations</h2>
      <div className={`glass hud ${styles.group}`}>
        <Toggle
          label="Animations"
          description={
            reduced
              ? "Désactivées : « Réduire les animations » est actif sur l'appareil"
              : 'Ouverture du Pokédex et transitions Ball'
          }
          checked={settings.ballAnimations && !reduced}
          disabled={reduced}
          onChange={(v) => update('ballAnimations', v)}
        />
        <Toggle
          label="Son de clic"
          description="Coupé si l'iPhone est en mode silencieux"
          checked={settings.clickSound}
          onChange={(v) => {
            update('clickSound', v)
            if (v) {
              unlockAudio()
              setTimeout(playClick, 30)
            }
          }}
        />
      </div>

      <h2 className={styles.sectionTitle}>Les Balls ({BALL_KINDS.length})</h2>
      <div className={`glass hud ${styles.group}`}>
        <div className={styles.balls}>
          {BALL_KINDS.map((k) => (
            <button
              key={k}
              className={styles.ballCell}
              data-shake={shaking === k || undefined}
              onClick={() => {
                setShaking(null)
                requestAnimationFrame(() => setShaking(k))
              }}
              onAnimationEnd={() => setShaking(null)}
            >
              <Ball kind={k} size="100%" title={BALL_NAMES[k]} />
              {BALL_NAMES[k]}
            </button>
          ))}
        </div>
        <button className={styles.menuRow} onClick={onReplaySplash} disabled={reduced || !settings.ballAnimations}>
          <span>Rejouer l'ouverture du Pokédex</span>
        </button>
        <button
          className={styles.menuRow}
          onClick={() => ballTransition(() => {})}
          disabled={reduced || !settings.ballAnimations}
        >
          <span>Tester une transition Ball</span>
        </button>
      </div>

      <h2 className={styles.sectionTitle}>Données incomplètes</h2>
      <DataReport />

      <h2 className={styles.sectionTitle}>À propos</h2>
      <div className={`glass hud ${styles.group}`}>
        <div className={styles.about}>
          <strong>Version de l'appli</strong> {__APP_VERSION__}
          <br />
          <strong>Build</strong> {new Date(__BUILD_DATE__).toLocaleString('fr-FR')}
          <br />
          <strong>Données Pokémon</strong>{' '}
          {core
            ? `${core.meta.version} · ${core.meta.counts.species} espèces, ${core.meta.counts.pokemon} Pokémon, ${core.meta.counts.moves} attaques`
            : 'non chargées'}
          <br />
          <strong>Source</strong> PokéAPI ({core?.meta.source.pokeapi.slice(0, 7) ?? '—'})
          <br />
          Usage personnel. Toutes vos données restent sur cet appareil.
        </div>
      </div>
    </>
  )
}
