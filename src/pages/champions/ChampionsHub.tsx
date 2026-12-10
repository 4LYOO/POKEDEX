import { useLiveQuery } from 'dexie-react-hooks'
import { useNavigate } from 'react-router-dom'
import { db } from '../../db/db'
import { useDataFile } from '../../data/hooks'
import { useData } from '../../data/store'
import { useTeams } from '../../team/store'
import { metaView, useMeta } from '../../champions/meta'
import { FormatSwitch, fmtMonth, pct, pokemonName, useChampionsFormat } from '../../champions/ui'
import { BallLoader } from '../../components/BallLoader'
import { PokemonImage } from '../../components/pokedex/PokemonImage'
import { PageTitle } from '../../components/ui/PageTitle'
import { IconChevronRight } from '../../components/icons'
import styles from '../pages.module.css'
import ch from '../champions.module.css'

type Regulations = { regulations: { key: string; from?: string; to?: string }[] }

/** Onglet Champions : point d'entrée de la partie compétitive. */
export function ChampionsHub() {
  const { core } = useData()
  const meta = useMeta()
  const champions = useDataFile<Regulations>('champions.json')
  const navigate = useNavigate()
  const [format, setFormat] = useChampionsFormat()
  const teams = useTeams()
  const matches = useLiveQuery(() => db.matches.toArray(), [])

  if (!core || meta === null) return <BallLoader label="Chargement…" />
  const mv = metaView(meta, format)
  const f = mv?.f
  const myTeams = (teams ?? []).filter((t) => t.gameKey === 'champions')
  const myMatches = (matches ?? []).filter((m) => m.format === format)
  const wins = myMatches.filter((m) => m.result === 'win').length

  const modules = [
    {
      to: '/champions/equipes',
      code: '04.1',
      title: 'Team Builder',
      detail: myTeams.length ? `${myTeams.length} équipe${myTeams.length > 1 ? 's' : ''} · conseils et sets de la méta` : 'Créer une équipe guidée par la méta',
    },
    { to: '/champions/tier-list', code: '04.2', title: 'Tier list', detail: 'Pokémon et cœurs d’équipe classés par la méta' },
    {
      to: '/champions/meta',
      code: '04.3',
      title: 'Méta et tournois',
      detail: f ? `${f.tournaments.length} tournois récents · usages, objets, attaques` : 'Usages, objets, attaques, tournois',
    },
    {
      to: '/champions/stats',
      code: '04.4',
      title: 'Mes stats',
      detail: myMatches.length ? `${wins} V – ${myMatches.length - wins} D · ${pct(wins / myMatches.length)} de victoires` : 'Noter ses combats, suivre sa progression',
    },
    { to: '/champions/reglement', code: '04.5', title: 'Règlement', detail: 'Règles, mécaniques, attaques modifiées, objets' },
    { to: '/champions/autorises', code: '04.6', title: 'Pokémon autorisés', detail: 'Liste du règlement en vigueur, nouveautés et Méga' },
  ]

  return (
    <>
      <PageTitle code="04">Champions</PageTitle>
      <p className={styles.subtitle}>La partie compétitive : méta, équipes et progression.</p>

      <section className={`glass hud ${ch.hero}`}>
        <span className="readout">
          <span className="led" data-color="green" aria-hidden /> Règlement {champions?.regulations[0]?.key ?? '…'}
          {champions?.regulations[0]?.to && ` · jusqu’au ${new Date(`${champions.regulations[0].to}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}`}
        </span>
        <h2 className={ch.reg}>
          {mv?.fromTournaments ? (
            <>
              Méta du règlement <span style={{ whiteSpace: 'nowrap' }}>{mv.regulation}</span>
            </>
          ) : (
            <>
              Méta {meta ? fmtMonth(meta.sources.smogon.month) : ''}
              {meta?.sources.smogon.regulation && meta.sources.smogon.regulation !== champions?.regulations[0]?.key && ` (règlement ${meta.sources.smogon.regulation})`}
            </>
          )}
        </h2>
        <p className={ch.format}>
          {!f
            ? 'Données de méta indisponibles'
            : mv?.fromTournaments
              ? `${f.fresh!.teams.toLocaleString('fr-FR')} équipes de ${f.fresh!.tournaments} tournois analysées`
              : `${f.battles.toLocaleString('fr-FR')} combats classés analysés (joueurs ≥ ${meta!.sources.smogon.cutoff})`}
        </p>
        <FormatSwitch value={format} onChange={setFormat} />
        {f && (
          <div className={ch.topRow} data-noswipe>
            {f.pokemon.slice(0, 8).map((p, i) => (
              <button key={p.id} className={ch.topMon} onClick={() => navigate(`/champions/pokemon/${p.id}`)}>
                <span className={ch.topRank}>{i + 1}</span>
                <span className={ch.monImg}>
                  <PokemonImage id={p.id} kind="thumb" />
                </span>
                <span className={ch.topName}>{pokemonName(core, p.id)}</span>
                <span className={ch.topPct}>{pct(p.usage)}</span>
              </button>
            ))}
          </div>
        )}
      </section>

      <div className={ch.modules}>
        {modules.map((m) => (
          <button key={m.to} className={`glass hud ${ch.module}`} onClick={() => navigate(m.to)}>
            <span className="readout">Module {m.code}</span>
            <span className={ch.moduleTitle}>{m.title}</span>
            <span className={ch.moduleDetail}>{m.detail}</span>
            <IconChevronRight className={ch.moduleArrow} />
          </button>
        ))}
      </div>

      <h2 className={styles.sectionTitle}>Pour aller plus loin</h2>
      <div className={`glass hud ${styles.group}`}>
        <a className={styles.menuRow} href="https://www.coupcritique.fr/entity/teams" target="_blank" rel="noopener noreferrer">
          <span>
            Équipes commentées sur Coup Critique
            <span className={ch.desc}>Site communautaire français : équipes détaillées, guides et tournois (ouvre le navigateur).</span>
          </span>
          <IconChevronRight />
        </a>
      </div>
      <p className={ch.source}>
        Sources enregistrées dans l’appli (aucune connexion à ces sites) : statistiques Smogon / Pokémon Showdown, tournois Limitless, équipes et sets de Coup Critique
        {meta ? ` · relevé du ${new Date(meta.updatedAt).toLocaleDateString('fr-FR')}` : ''}.
      </p>
    </>
  )
}
