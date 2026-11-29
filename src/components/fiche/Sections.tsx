import { useState } from 'react'
import { defenseGroups, displayedStats, statRange } from '../../data/fiche'
import type { GameContext } from '../../data/games'
import { useDataFile } from '../../data/hooks'
import { STAT_SHORT } from '../../data/labels'
import { statsInGen } from '../../data/logic'
import type { Core, Names, Pokemon, Species } from '../../data/schema'
import { typeKey } from '../../data/types'
import { TypeChip } from '../ui/TypeChip'
import { BallLoader } from '../BallLoader'
import { useSettings } from '../../state/settings'
import styles from '../../pages/fiche.module.css'

type Props = { core: Core; p: Pokemon; s: Species; ctx: GameContext }

/** Mention discrète pour une donnée absente : jamais de valeur inventée. */
export const Missing = ({ children }: { children: string }) => <p className={styles.missing}>{children}</p>

// ---------------------------------------------------------------- Infos

type FlavorChunk = Record<number, [number, 'fr' | 'en', string][]>

export function InfoSection({ core, p, s, ctx }: Props) {
  const { settings } = useSettings()
  const chunk = useDataFile<FlavorChunk>(`flavor/${Math.floor((s.id - 1) / 100)}.json`)
  const [all, setAll] = useState(false)
  const label = (group: string, id: number | undefined) =>
    id === undefined ? null : ((core.labels[group] as Record<number, Names>)?.[id]?.fr ?? null)

  const versionName = new Map<number, { name: string; order: number }>()
  for (const g of core.games) for (const v of g.versions) versionName.set(v.id, { name: v.n.fr, order: g.order })
  const entries = (chunk?.[s.id] ?? []).slice().sort((a, b) => (versionName.get(a[0])?.order ?? 0) - (versionName.get(b[0])?.order ?? 0))
  const gameVersions = new Set(ctx.games.flatMap((g) => g.versions.map((v) => v.id)))
  // Jeu choisi : ses descriptions ; sinon la plus récente
  const chosen = ctx.game?.versions.find((v) => v.key === settings.version)?.id
  const shown = (ctx.game ? entries.filter(([v]) => gameVersions.has(v)) : entries.slice(-1)).sort((a, b) => (b[0] === chosen ? 1 : 0) - (a[0] === chosen ? 1 : 0))
  // Deux versions au même texte : on n'en affiche qu'un
  const unique = (list: typeof entries) => {
    const seen = new Map<string, string[]>()
    for (const [v, , text] of list) seen.set(text, [...(seen.get(text) ?? []), versionName.get(v)?.name ?? ''])
    return [...seen].map(([text, names]) => ({ text, names, en: list.find((x) => x[2] === text)?.[1] === 'en' }))
  }

  const gender =
    s.gender < 0 ? 'Asexué' : s.gender === 0 ? '100 % mâle' : s.gender === 8 ? '100 % femelle' : `${100 - s.gender * 12.5} % mâle · ${s.gender * 12.5} % femelle`
  const status = [s.legendary && 'Légendaire', s.mythical && 'Fabuleux', s.ultraBeast && 'Ultra-Chimère', s.paradox && 'Paradoxe', s.starter && 'Starter', s.baby && 'Bébé'].filter(Boolean)

  return (
    <>
      <div className={styles.flavor}>
        {chunk === null ? (
          <BallLoader size={32} />
        ) : unique(shown).length ? (
          unique(shown).map((f) => (
            <blockquote key={f.text}>
              <p>{f.text}</p>
              <cite className="readout">
                {f.names.join(' · ')}
                {f.en && ' · en anglais'}
              </cite>
            </blockquote>
          ))
        ) : (
          <Missing>{ctx.game ? `Description non disponible pour ${ctx.game.n.fr}.` : 'Description non disponible.'}</Missing>
        )}
        {entries.length > shown.length && (
          <button className={styles.more} onClick={() => setAll((v) => !v)}>
            {all ? 'Masquer les autres jeux' : `Descriptions des autres jeux (${unique(entries).length})`}
          </button>
        )}
        {all &&
          unique(entries.filter((e) => !shown.includes(e))).map((f) => (
            <blockquote key={f.text} className={styles.flavorOther}>
              <p>{f.text}</p>
              <cite className="readout">
                {f.names.join(' · ')}
                {f.en && ' · en anglais'}
              </cite>
            </blockquote>
          ))}
      </div>

      <dl className={styles.facts}>
        <dt>Taille</dt>
        <dd>{p.h !== undefined ? `${(p.h / 10).toLocaleString('fr-FR')} m` : '—'}</dd>
        <dt>Poids</dt>
        <dd>{p.w !== undefined ? `${(p.w / 10).toLocaleString('fr-FR')} kg` : '—'}</dd>
        <dt>Sexe</dt>
        <dd>{gender}</dd>
        <dt>Taux de capture</dt>
        <dd>{s.capture} / 255</dd>
        <dt>Bonheur de base</dt>
        <dd>{s.happy ?? '—'}</dd>
        <dt>Expérience de base</dt>
        <dd>{p.xp ?? '—'}</dd>
        <dt>Courbe d’expérience</dt>
        <dd>{label('growthRates', s.growth) ?? '—'}</dd>
        <dt>Groupes d’œufs</dt>
        <dd>{s.eggs?.map((e) => label('eggGroups', e)).join(', ') || '—'}</dd>
        <dt>Éclosion</dt>
        <dd>{s.hatch !== undefined ? `${s.hatch} cycles (environ ${(s.hatch * 255).toLocaleString('fr-FR')} pas)` : '—'}</dd>
        <dt>Couleur</dt>
        <dd>{label('colors', s.color) ?? '—'}</dd>
        <dt>Forme du corps</dt>
        <dd>{label('shapes', s.shape) ?? '—'}</dd>
        <dt>Habitat</dt>
        <dd>{label('habitats', s.habitat) ?? '—'}</dd>
        <dt>Apparition</dt>
        <dd>{label('generations', s.gen) ?? `Génération ${s.gen}`}</dd>
        {status.length > 0 && (
          <>
            <dt>Statut</dt>
            <dd>{status.join(', ')}</dd>
          </>
        )}
      </dl>
    </>
  )
}

// ---------------------------------------------------------------- Stats

export function StatsSection({ p, ctx }: Props) {
  const raw = statsInGen(p, ctx.gen)
  const gen1Special = ctx.gen === 1 ? p.stp?.find((x) => x.until >= 1 && x.s[8] !== undefined)?.s[8] : undefined
  const stats = displayedStats(raw, ctx.gen, gen1Special)
  const total = stats.reduce((a, b) => a + b.value, 0)
  const evs = p.ev.map((v, i) => (v ? `${v} ${STAT_SHORT[i]}` : null)).filter(Boolean)
  return (
    <>
      {stats.map((st) => (
        <div key={st.index} className={styles.statRow}>
          <span className={styles.statLabel}>{st.label}</span>
          <span className={styles.statValue}>{st.value}</span>
          <span className={styles.bar}>
            <span style={{ width: `${Math.min(100, (st.value / 200) * 100)}%`, ['--h' as string]: Math.min(120, st.value) }} />
          </span>
        </div>
      ))}
      <div className={`${styles.statRow} ${styles.total}`}>
        <span className={styles.statLabel}>Total</span>
        <span className={styles.statValue}>{total}</span>
        <span />
      </div>
      {ctx.gen === 1 && <p className={styles.note}>1re génération : une seule stat Spécial (attaque et défense spéciales).</p>}

      <h3 className={styles.subTitle}>Stats aux niveaux 50 et 100</h3>
      <table className={styles.table}>
        <thead>
          <tr>
            <th />
            <th colSpan={2}>Niv. 50</th>
            <th colSpan={2}>Niv. 100</th>
          </tr>
          <tr className={styles.subHead}>
            <th />
            <th>min</th>
            <th>max</th>
            <th>min</th>
            <th>max</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((st) => {
            const [a, b] = statRange(st.value, st.index, 50, ctx.gen)
            const [c, d] = statRange(st.value, st.index, 100, ctx.gen)
            return (
              <tr key={st.index}>
                <th>{st.short}</th>
                <td>{a}</td>
                <td>{b}</td>
                <td>{c}</td>
                <td>{d}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className={styles.note}>
        {ctx.gen <= 2
          ? 'Min : DV 0, sans stat exp. Max : DV 15, stat exp maximale (formule des générations 1 et 2).'
          : 'Min : IV 0, EV 0, nature défavorable. Max : IV 31, EV 252, nature favorable.'}
      </p>

      <h3 className={styles.subTitle}>{ctx.game?.key === 'lets-go-pikachu-lets-go-eevee' ? 'EV rapportés (AV dans ce jeu)' : 'EV rapportés'}</h3>
      <p className={styles.evs}>{evs.length ? evs.join(' · ') : '—'}</p>
    </>
  )
}

// ---------------------------------------------------------------- Défense

export function DefenseSection({ core, ctx, types }: Props & { types: number[] }) {
  const g = defenseGroups(core, types, ctx.gen)
  const rows: [string, number[]][] = [
    ['Très vulnérable ×4', g.x4],
    ['Vulnérable ×2', g.x2],
    ['Résiste ×½', g.x05],
    ['Résiste ×¼', g.x025],
    ['Immunisé ×0', g.x0],
  ]
  return (
    <>
      {rows.map(([label, list]) =>
        list.length ? (
          <div key={label} className={styles.defRow}>
            <span className="readout">{label}</span>
            <div className={styles.chipList}>
              {list.map((t) => (
                <TypeChip key={t} type={typeKey(t)} size="sm" />
              ))}
            </div>
          </div>
        ) : null,
      )}
      <p className={styles.note}>
        Table des types {ctx.gen <= 1 ? 'de la 1re génération' : ctx.gen <= 5 ? 'des générations 2 à 5' : 'depuis la 6e génération'}. Les talents
        (Lévitation, Absorb Eau…) peuvent modifier ces valeurs.
      </p>
    </>
  )
}

// ---------------------------------------------------------------- Talents

type Ability = { id: number; n: Names; gen: number; d?: string; dLang?: 'en' }

const NO_ABILITIES = new Set(['lets-go-pikachu-lets-go-eevee', 'legends-arceus'])

export function AbilitiesSection({ p, ctx }: Props) {
  const abilities = useDataFile<Ability[]>('abilities.json')
  if (ctx.game && (ctx.gen <= 2 || NO_ABILITIES.has(ctx.game.key))) return <Missing>{`Les talents n'existent pas dans ${ctx.game.n.fr}.`}</Missing>
  if (abilities === null) return <BallLoader size={32} />

  // Talents de la génération : historique éventuel, pas de talent caché avant la 5e génération
  const past = p.ap?.filter((x) => x.until >= ctx.gen).sort((a, b) => a.until - b.until)[0]
  let list: [number, boolean][] = p.a.map(([id, hidden]) => [id, !!hidden])
  if (past) {
    const bySlot = new Map(p.a.map(([id, hidden], i) => [hidden ? 3 : i + 1, [id, !!hidden] as [number, boolean]]))
    for (const [id, hidden, slot] of past.a) {
      if (id) bySlot.set(slot, [id, !!hidden])
      else bySlot.delete(slot)
    }
    list = [...bySlot.entries()].sort((a, b) => a[0] - b[0]).map(([, v]) => v)
  }
  if (ctx.game && ctx.gen < 5) list = list.filter(([, hidden]) => !hidden)
  const byId = new Map((abilities ?? []).map((a) => [a.id, a]))

  return (
    <ul className={styles.abilityList}>
      {list.map(([id, hidden]) => {
        const a = byId.get(id)
        return (
          <li key={`${id}-${hidden}`}>
            <div className={styles.abilityHead}>
              <span>
                {a?.n.fr ?? '—'} {a && a.n.en !== a.n.fr && <span className="en">{a.n.en}</span>}
              </span>
              {hidden && <span className="readout">Talent caché</span>}
            </div>
            {a?.d ? (
              <p>
                {a.d}
                {a.dLang === 'en' && <span className={styles.lang}> (en anglais)</span>}
              </p>
            ) : (
              <p className={styles.missing}>Description non disponible.</p>
            )}
            {a && <span className={styles.meta}>Apparu en {a.gen}e génération</span>}
          </li>
        )
      })}
    </ul>
  )
}
