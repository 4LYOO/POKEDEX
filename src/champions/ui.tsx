import { useEffect, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import type { Core } from '../data/schema'
import type { Meta, MetaView } from './meta'
import { IconBack } from '../components/icons'
import type { ChampionsFormat } from '../team/model'
import styles from '../pages/pages.module.css'
import px from '../components/pokedex/pokedex.module.css'
import ch from '../pages/champions.module.css'

const FORMAT_KEY = 'pokedex.championsFormat'

/** Format affiché (double ou simple), mémorisé entre les pages Champions. */
export function useChampionsFormat(): [ChampionsFormat, (f: ChampionsFormat) => void] {
  const [format, setFormat] = useState<ChampionsFormat>(() => (localStorage.getItem(FORMAT_KEY) === 'singles' ? 'singles' : 'doubles'))
  useEffect(() => {
    try {
      localStorage.setItem(FORMAT_KEY, format)
    } catch {
      /* stockage indisponible */
    }
  }, [format])
  return [format, setFormat]
}

export function FormatSwitch({ value, onChange }: { value: ChampionsFormat; onChange: (f: ChampionsFormat) => void }) {
  return (
    <div className={px.segment} role="radiogroup" aria-label="Format">
      {(
        [
          ['doubles', 'Double · 4v4'],
          ['singles', 'Simple · 3v3'],
        ] as const
      ).map(([k, label]) => (
        <button key={k} role="radio" aria-checked={value === k} onClick={() => onChange(k)}>
          {label}
        </button>
      ))}
    </div>
  )
}

export function BackTo({ to, label = 'Retour' }: { to: string; label?: string }) {
  const navigate = useNavigate()
  return (
    <button className={`glass ${styles.iconButton}`} onClick={() => navigate(to)} aria-label={label}>
      <IconBack />
    </button>
  )
}

/** Barre de part (0-1) avec libellé et pourcentage. */
export function ShareRow({ label, share, onClick, extra }: { label: ReactNode; share: number; onClick?: () => void; extra?: ReactNode }) {
  const content = (
    <>
      <span className={ch.shareLabel}>{label}</span>
      <span className={ch.shareBar} aria-hidden>
        <span style={{ width: `${Math.min(100, share * 100)}%` }} />
      </span>
      <span className={ch.sharePct}>{pct(share)}</span>
      {extra}
    </>
  )
  return onClick ? (
    <button className={ch.shareRow} onClick={onClick}>
      {content}
    </button>
  ) : (
    <div className={ch.shareRow}>{content}</div>
  )
}

export const pct = (x: number) => `${(x * 100).toLocaleString('fr-FR', { maximumFractionDigits: x < 0.1 ? 1 : 0 })} %`

/** Nom français d'un Pokémon (variété), forme comprise. */
/** Noms par variété, calculés une fois par jeu de données (appelé des milliers de fois par les suggestions). */
const nameCache = new WeakMap<Core, Map<number, string>>()
export function pokemonName(core: Core, id: number): string {
  let names = nameCache.get(core)
  if (!names) {
    const species = new Map(core.species.map((x) => [x.id, x]))
    names = new Map(
      core.pokemon.map((p) => {
        const s = species.get(p.sp)
        return [p.id, p.def ? (s?.n.fr ?? '?') : (p.n?.fr ?? s?.n.fr ?? '?')]
      }),
    )
    nameCache.set(core, names)
  }
  return names.get(id) ?? '?'
}

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
/**
 * Statistiques d'un règlement plus ancien que celui en vigueur (Smogon publie un mois après coup) : phrase d'avertissement.
 */
export function statsLag(meta: { sources: { smogon: { regulation?: string }; limitless: { regulation?: string | null } } } | null | undefined) {
  const stats = meta?.sources.smogon.regulation
  const current = meta?.sources.limitless.regulation
  return stats && current && stats !== current
    ? `Statistiques du règlement ${stats} : celles du règlement ${current}, en vigueur, seront publiées le mois prochain. Les tournois sont ceux du règlement ${current}.`
    : null
}
/**
 * Origine des chiffres de la méta, en une phrase : équipes de tournoi du règlement en vigueur (quand Smogon est en
 * retard) ou combats classés Smogon.
 */
export function viewSource(meta: Meta, view: MetaView): string {
  const fr = view.f.fresh
  if (view.fromTournaments && fr)
    return `Chiffres tirés des ${fr.teams.toLocaleString('fr-FR')} équipes publiées de ${fr.tournaments} tournois du règlement ${fr.regulation} (Limitless, tournois d’au moins 16 joueurs). Smogon publiera les combats classés du règlement ${fr.regulation} le mois prochain.`
  return `Combats classés des joueurs ≥ ${meta.sources.smogon.cutoff} (${fmtMonth(meta.sources.smogon.month)}${view.regulation ? `, règlement ${view.regulation}` : ''}).`
}
/** « tournois du règlement M-D (depuis le 2 décembre) » ou « tournois des 45 derniers jours » */
export function tournamentsScope(meta: { sources: { limitless: { days: number; regulation?: string | null; since?: string | null } } }) {
  const l = meta.sources.limitless
  return l.regulation && l.since
    ? `tournois du règlement ${l.regulation} (depuis le ${new Date(`${l.since}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })})`
    : `tournois des ${l.days} derniers jours`
}
export const fmtMonth = (ym: string) => new Date(`${ym}-01T12:00:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
