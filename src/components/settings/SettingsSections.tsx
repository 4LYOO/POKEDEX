import { useEffect, useRef, useState } from 'react'
import { genLabel, mainGamesByGen } from '../../data/games'
import { useDataFile } from '../../data/hooks'
import { useMedia } from '../../data/media'
import { useData } from '../../data/store'
import { useSettings } from '../../state/settings'
import { cachedCount, clearDownloads, downloadPack, formatBytes, offlinePacks, storageEstimate, type ImagesInfo, type Pack } from '../../state/offline'
import { exportAll, readBackup, restoreAll, type BackupSummary } from '../../state/fullBackup'
import { Sheet, sheetStyles as sh } from '../ui/Sheet'
import styles from '../../pages/pages.module.css'
import st from './settings.module.css'

// ---------------------------------------------------------------- Thème et jeu par défaut

export function ThemeAndGame() {
  const { settings, update } = useSettings()
  const { core } = useData()
  return (
    <div className={`glass hud ${styles.group}`}>
      <div className={st.row}>
        <span>Thème</span>
        <span className={st.segment} role="radiogroup" aria-label="Thème">
          {(
            [
              ['dark', 'Sombre'],
              ['light', 'Clair'],
              ['auto', 'Automatique'],
            ] as const
          ).map(([k, label]) => (
            <button key={k} role="radio" aria-checked={settings.theme === k} onClick={() => update('theme', k)}>
              {label}
            </button>
          ))}
        </span>
      </div>
      <label className={st.row}>
        <span className={st.rowText}>
          <span>Jeu par défaut</span>
          <span className={st.desc}>Jeu sélectionné à l’ouverture de l’appli</span>
        </span>
        <select className={st.select} value={settings.defaultGame} onChange={(e) => update('defaultGame', e.target.value)}>
          <option value="last">Dernier jeu utilisé</option>
          <option value="all">Tous les jeux</option>
          {core &&
            mainGamesByGen(core).map(([gen, games]) => (
              <optgroup key={gen} label={genLabel(gen)}>
                {games.map((g) => (
                  <option key={g.key} value={g.key}>
                    {g.n.fr}
                  </option>
                ))}
              </optgroup>
            ))}
        </select>
      </label>
    </div>
  )
}

// ---------------------------------------------------------------- Hors ligne

type PackState = { cached: number; downloading: boolean; done: number; failed: number }

export function OfflineSection() {
  const { core } = useData()
  const { settings } = useSettings()
  const media = useMedia()
  const images = useDataFile<ImagesInfo>('images.json')
  const [state, setState] = useState<Record<string, PackState>>({})
  const [estimate, setEstimate] = useState<{ usage: number; quota: number } | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const aborts = useRef<Record<string, AbortController>>({})

  const packs: Pack[] = core && media && images ? offlinePacks(core, images, media, settings.gameId === 'all' ? null : settings.gameId, settings.version) : []
  const packKeys = packs.map((p) => p.key).join(',')

  const refresh = async () => {
    setEstimate(await storageEstimate())
    const next: Record<string, PackState> = {}
    for (const p of packs) next[p.key] = { cached: await cachedCount(p), downloading: false, done: 0, failed: 0 }
    // On ne garde l'état « en cours » que des téléchargements réellement actifs
    setState((prev) => Object.fromEntries(Object.entries(next).map(([k, v]) => [k, aborts.current[k] && prev[k] ? prev[k] : v])))
  }
  useEffect(() => {
    if (packs.length) void refresh()
  }, [packKeys])
  useEffect(() => () => Object.values(aborts.current).forEach((a) => a.abort()), [])

  const start = async (p: Pack) => {
    const ctrl = new AbortController()
    aborts.current[p.key] = ctrl
    setMessage(null)
    setState((s) => ({ ...s, [p.key]: { ...(s[p.key] ?? { cached: 0, failed: 0 }), downloading: true, done: s[p.key]?.cached ?? 0 } }))
    try {
      const { failed } = await downloadPack(p, (done) => setState((s) => ({ ...s, [p.key]: { ...s[p.key], done } })), ctrl.signal)
      if (failed) setMessage(`${failed} fichier${failed > 1 ? 's' : ''} n’ont pas pu être téléchargés (connexion ?). Relancez pour réessayer.`)
    } catch (e) {
      setMessage((e as Error).message)
    }
    delete aborts.current[p.key]
    await refresh()
  }

  if (!packs.length) return <p className={st.hint}>Analyse des fichiers déjà téléchargés…</p>

  return (
    <>
      <div className={`glass hud ${styles.group}`}>
        {packs.map((p) => {
          const s = state[p.key]
          const complete = s && s.cached >= p.urls.length
          const done = s?.downloading ? s.done : (s?.cached ?? 0)
          return (
            <div key={p.key} className={st.pack}>
              <div className={st.packHead}>
                <span className={st.rowText}>
                  <span>{p.label}</span>
                  <span className={st.desc}>
                    {p.detail} · {formatBytes(p.bytes)}
                  </span>
                </span>
                {s?.downloading ? (
                  <button className={st.secondary} onClick={() => aborts.current[p.key]?.abort()}>
                    Arrêter
                  </button>
                ) : complete ? (
                  <span className="readout">
                    <span className="led" data-color="green" aria-hidden />
                    Disponible
                  </span>
                ) : (
                  <button className={st.primary} onClick={() => start(p)}>
                    {done > 0 ? 'Compléter' : 'Télécharger'}
                  </button>
                )}
              </div>
              <div className={st.bar} role="progressbar" aria-valuemin={0} aria-valuemax={p.urls.length} aria-valuenow={done} aria-label={`${p.label} : ${done} sur ${p.urls.length}`}>
                <span style={{ width: `${(done / p.urls.length) * 100}%` }} />
              </div>
              <span className={st.count}>
                {done} / {p.urls.length}
              </span>
            </div>
          )
        })}
      </div>
      {message && <p className={st.warn}>{message}</p>}
      <div className={`glass hud ${styles.group}`} style={{ marginTop: 'var(--s-3)' }}>
        <div className={st.row}>
          <span className={st.rowText}>
            <span>Espace utilisé</span>
            <span className={st.desc}>
              {estimate ? `${formatBytes(estimate.usage)} sur ${formatBytes(estimate.quota)} disponibles` : 'Estimation indisponible dans ce navigateur'}
            </span>
          </span>
          <button
            className={st.secondary}
            onClick={async () => {
              await clearDownloads()
              setMessage('Images et cris téléchargés supprimés. Les données et les miniatures restent disponibles hors ligne.')
              await refresh()
            }}
          >
            Vider
          </button>
        </div>
      </div>
      <p className={st.hint}>
        Les données (fiches, attaques, lieux, descriptions) et les miniatures sont toujours disponibles hors ligne. Ce qui est consulté avec une connexion est aussi gardé.
      </p>
    </>
  )
}

// ---------------------------------------------------------------- Sauvegarde complète

export function BackupSection() {
  const [message, setMessage] = useState<string | null>(null)
  const [pending, setPending] = useState<{ data: Parameters<typeof restoreAll>[0]; summary: BackupSummary } | null>(null)
  const [close, setClose] = useState(0)
  return (
    <>
      <div className={`glass hud ${styles.group}`}>
        <button
          className={styles.menuRow}
          onClick={async () => {
            const r = await exportAll()
            setMessage(`Sauvegarde créée : ${r.teams} équipe(s), ${r.captures} capture(s), ${r.favorites} favori(s).`)
          }}
        >
          <span>Sauvegarder toutes mes données</span>
        </button>
        <label className={styles.menuRow} style={{ cursor: 'pointer' }}>
          <span>Restaurer une sauvegarde</span>
          <input
            type="file"
            accept="application/json,.json"
            hidden
            onChange={async (e) => {
              const file = e.target.files?.[0]
              e.target.value = ''
              if (!file) return
              try {
                setPending(await readBackup(file))
                setMessage(null)
              } catch (err) {
                setMessage((err as Error).message)
              }
            }}
          />
        </label>
      </div>
      <p className={st.hint}>{message ?? 'Un fichier JSON avec vos réglages, équipes, captures, favoris et comparateur. Il reste sur votre appareil.'}</p>

      {pending && (
        <Sheet title="Restaurer la sauvegarde" onClose={() => setPending(null)} closeSignal={close}>
          <p className={st.confirm}>
            Sauvegarde du {new Date(pending.summary.exportedAt).toLocaleString('fr-FR')} : {pending.summary.teams} équipe(s), {pending.summary.captures} capture(s),{' '}
            {pending.summary.favorites} favori(s).
          </p>
          <p className={st.warn}>Vos données actuelles seront remplacées. Pensez à les sauvegarder d’abord si besoin.</p>
          <div className={st.actions}>
            <button className={sh.secondary} onClick={() => setClose((n) => n + 1)}>
              Annuler
            </button>
            <button
              className={sh.primary}
              onClick={async () => {
                await restoreAll(pending.data)
                window.location.reload()
              }}
            >
              Remplacer mes données
            </button>
          </div>
        </Sheet>
      )}
    </>
  )
}
