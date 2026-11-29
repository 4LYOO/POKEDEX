import { useEffect, useState } from 'react'
import { loadData } from '../data/store'
import type { GameReport } from '../data/schema'
import styles from '../pages/pages.module.css'

/** Résumé discret du rapport de build : ce qui manque, jeu par jeu. Rien n'est inventé. */
export function DataReport() {
  const [report, setReport] = useState<GameReport[] | null>(null)
  useEffect(() => {
    loadData<GameReport[]>('report.json').then(setReport).catch(() => setReport([]))
  }, [])

  if (!report) return null
  const rows = report
    .filter((r) => !r.noDex && !r.japanOnly)
    .map((r) => {
      const issues: string[] = []
      if (r.noLearnset) issues.push('aucune attaque')
      else if (r.movesMissing) issues.push(`${r.movesMissing} sans attaques`)
      if (r.flavorMissing) issues.push(`${r.flavorMissing} sans description`)
      if (r.noEncounters) issues.push('lieux de capture absents')
      return { r, issues }
    })
    .filter((x) => x.issues.length)

  return (
    <div className={`glass hud ${styles.group}`}>
      <div className={styles.about}>
        Certaines données ne sont pas encore disponibles dans PokéAPI. Elles sont signalées dans l'appli, jamais
        inventées.
      </div>
      {rows.map(({ r, issues }) => (
        <div key={r.key} className={styles.reportRow}>
          <span>{r.n.fr}</span>
          <span className={styles.reportIssues}>{issues.join(' · ')}</span>
        </div>
      ))}
    </div>
  )
}
