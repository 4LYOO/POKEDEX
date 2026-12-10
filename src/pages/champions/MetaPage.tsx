import { useNavigate, useParams } from 'react-router-dom'
import { useDataFile, useMovesIndex } from '../../data/hooks'
import { useData } from '../../data/store'
import { aggregate, CHAMPIONS_RULES, metaView, teamTags, useMeta, type MetaTeam } from '../../champions/meta'
import { BackTo, FormatSwitch, fmtDate, fmtMonth, pokemonName, ShareRow, statsLag, tournamentsScope, useChampionsFormat, viewSource } from '../../champions/ui'
import { useCoupCritique } from '../../champions/coupcritique'
import { CCTeamRow, useImportCC } from '../../components/team/CCTeamRow'
import { baseOf, megaForItem } from '../../champions/sets'
import { createTeam, updateTeam } from '../../team/store'
import { newMember } from '../../team/newMember'
import { useBallTransition } from '../../components/BallTransition'
import { BallLoader } from '../../components/BallLoader'
import { PokemonImage } from '../../components/pokedex/PokemonImage'
import { PageTitle } from '../../components/ui/PageTitle'
import { IconChevronRight } from '../../components/icons'
import styles from '../pages.module.css'
import ch from '../champions.module.css'

type Named = { id: number; key: string; n: { fr: string }; cat?: string }

/** Méta globale : usages, objets, attaques et tournois récents. */
export function MetaPage() {
  const { core } = useData()
  const meta = useMeta()
  const items = useDataFile<Named[]>('items.json')
  const moves = useMovesIndex(true)
  const navigate = useNavigate()
  const [format, setFormat] = useChampionsFormat()
  const community = useCoupCritique()
  const importCC = useImportCC(core!)

  if (!core || meta === null) return <BallLoader label="Chargement…" />
  const mv = metaView(meta, format)
  const f = mv?.f
  // Équipes publiées sur Coup Critique pour le règlement en vigueur, les plus récentes d'abord
  const ccTeams = (community?.teams ?? []).filter((t) => t.format === format).sort((a, b) => Number(b.certified) - Number(a.certified) || b.date.localeCompare(a.date))

  return (
    <>
      <BackTo to="/champions" />
      <PageTitle code="04.3">Méta et tournois</PageTitle>
      <p className={styles.subtitle}>
        {meta && mv
          ? mv.fromTournaments
            ? viewSource(meta, mv)
            : `Combats classés de ${fmtMonth(meta.sources.smogon.month)} et ${tournamentsScope(meta)}.`
          : ''}
      </p>
      {!mv?.fromTournaments && statsLag(meta) && <p className={styles.subtitle}>{statsLag(meta)}</p>}
      <FormatSwitch value={format} onChange={setFormat} />
      {!f ? (
        <div className={`glass hud ${styles.empty}`}>
          <h2>Données indisponibles</h2>
        </div>
      ) : (
        <>
          <h2 className={styles.sectionTitle}>Tournois récents</h2>
          {f.tournaments.length === 0 ? (
            <p className={ch.muted}>Pas de tournois publics suivis dans ce format : les résultats viennent des combats classés.</p>
          ) : (
            <div className={`glass hud ${styles.group}`}>
              {f.tournaments.map((t) => (
                <button key={t.id} className={`${styles.menuRow} ${ch.tourRow}`} onClick={() => navigate(`/champions/tournois/${t.id}`)}>
                  <span className={ch.tourMain}>
                    <span>{t.name}</span>
                    <span className={ch.desc}>
                      {fmtDate(t.date)} · {t.players} joueurs · vainqueur : {t.teams[0]?.player}
                    </span>
                    <span className={ch.miniTeam}>
                      {t.teams[0]?.members.map((m, i) => (
                        <span key={i} className={ch.miniImg}>
                          <PokemonImage id={m.p} kind="thumb" />
                        </span>
                      ))}
                    </span>
                  </span>
                  <IconChevronRight />
                </button>
              ))}
            </div>
          )}

          {ccTeams.length > 0 && (
            <>
              <h2 className={styles.sectionTitle}>Équipes publiées sur Coup Critique</h2>
              <div className={`glass hud ${ch.block}`}>
                {ccTeams.slice(0, 8).map((t) => (
                  <CCTeamRow key={t.id} team={t} onImport={importCC} />
                ))}
              </div>
              <p className={ch.source}>
                {ccTeams.length} équipe{ccTeams.length > 1 ? 's' : ''} du règlement {community!.regulation} publiée{ccTeams.length > 1 ? 's' : ''} par la communauté Coup Critique
                {ccTeams.length > 8 ? ' (les 8 plus récentes)' : ''}. « Importer » reprend leurs sets complets, points de stats compris ; descriptions et conseils des auteurs sur le site.
              </p>
            </>
          )}

          <h2 className={styles.sectionTitle}>Pokémon les plus joués{mv?.fromTournaments ? ` (règlement ${mv.regulation})` : ''}</h2>
          <div className={`glass hud ${ch.block}`}>
            {f.pokemon.slice(0, 30).map((p, i) => (
              <ShareRow
                key={p.id}
                label={
                  <span className={ch.withImg}>
                    <span className={ch.rankNum}>{i + 1}</span>
                    <span className={ch.miniImg}>
                      <PokemonImage id={p.id} kind="thumb" />
                    </span>
                    {pokemonName(core, p.id)}
                  </span>
                }
                share={p.usage}
                onClick={() => navigate(`/champions/pokemon/${p.id}`)}
              />
            ))}
          </div>

          <h2 className={styles.sectionTitle}>Objets les plus tenus</h2>
          <div className={`glass hud ${ch.block}`}>
            {aggregate(f, 'items').map(([id, share]) => (
              <ShareRow key={id} label={items?.find((x) => x.id === id)?.n.fr ?? '…'} share={share} onClick={() => navigate(`/index/objets/${id}`)} />
            ))}
          </div>

          <h2 className={styles.sectionTitle}>Attaques les plus jouées</h2>
          <div className={`glass hud ${ch.block}`}>
            {aggregate(f, 'moves').map(([id, share]) => (
              // Six Pokémon par équipe : part des Pokémon qui portent l'attaque
              <ShareRow key={id} label={moves?.find((x) => x.id === id)?.n.fr ?? '…'} share={share / 6} onClick={() => navigate(`/index/attaques/${id}`)} />
            ))}
          </div>
          <p className={ch.source}>
            {mv?.fromTournaments
              ? `Objets : part des ${f.fresh!.teams} équipes de tournoi du règlement ${mv.regulation} qui en tiennent un. Attaques : part des Pokémon qui la portent.`
              : 'Objets : part des équipes qui en tiennent un. Attaques : part des Pokémon qui la portent (estimations d’après les usages).'}
          </p>
        </>
      )}
    </>
  )
}

/** Tournoi : équipes du top cut, détaillées et importables. */
export function TournamentPage() {
  const { id } = useParams()
  const { core } = useData()
  const meta = useMeta()
  const items = useDataFile<Named[]>('items.json')
  const abilities = useDataFile<Named[]>('abilities.json')
  const moves = useMovesIndex(true)
  const navigate = useNavigate()
  const ballTransition = useBallTransition()

  if (!core || meta === null) return <BallLoader label="Chargement…" />
  const format = meta?.formats.find((f) => f.tournaments.some((t) => t.id === id))
  const t = format?.tournaments.find((x) => x.id === id)
  if (!t || !format) return <p>Tournoi introuvable.</p>

  const name = (list: Named[] | null | undefined, i: number | null) => (i ? (list?.find((x) => x.id === i)?.n.fr ?? '…') : '—')
  const lookups = {
    abilityKey: (i: number) => abilities?.find((x) => x.id === i)?.key,
    moveKey: (i: number) => (moves as { id: number; key?: string }[] | null)?.find((x) => x.id === i)?.key,
    isMegaStone: (i: number) => items?.find((x) => x.id === i)?.cat === 'mega-stones',
  }

  const importTeam = async (team: MetaTeam) => {
    const created = await createTeam('champions', `${t.name.slice(0, 28)} · ${team.placing}ᵉ`, format.key)
    const members = team.members.map((m) => {
      const { base } = baseOf(core, m.p)
      const stone = m.item && lookups.isMegaStone(m.item) ? items?.find((x) => x.id === m.item) : undefined
      const megaForm = stone ? megaForItem(core, base, stone.key) : null
      return {
        ...newMember(core, base, CHAMPIONS_RULES),
        item: m.item,
        ...(m.ability ? { ability: m.ability } : {}),
        nature: m.nature,
        moves: [...m.moves, null, null, null, null].slice(0, 4),
        mega: megaForm,
      }
    })
    await updateTeam(created.id, { members })
    ballTransition(() => navigate(`/equipes/${created.id}`))
  }

  return (
    <>
      <BackTo to="/champions/meta" />
      <PageTitle code="04.3">Tournoi</PageTitle>
      <p className={styles.subtitle}>
        {t.name} · {fmtDate(t.date)} · {t.players} joueurs · règlement {t.format}
      </p>
      {t.teams.map((team) => {
        const tags = teamTags(team.members, lookups)
        return (
          <section key={`${team.placing}-${team.player}`} className={`glass hud ${ch.tourTeam}`}>
            <div className={ch.tourTeamHead}>
              <span className={ch.placing}>{team.placing}ᵉ</span>
              <span className={ch.tourMain}>
                <strong>{team.player}</strong>
                <span className={ch.desc}>
                  {team.record[0]} V – {team.record[1]} D{team.record[2] ? ` – ${team.record[2]} N` : ''}
                  {team.country ? ` · ${team.country}` : ''}
                </span>
              </span>
              <button className={`glass ${ch.smallBtn}`} onClick={() => importTeam(team)}>
                Importer
              </button>
            </div>
            {tags.length > 0 && (
              <div className={ch.tags}>
                {tags.map((tag) => (
                  <span key={tag} className={ch.tag}>
                    {tag}
                  </span>
                ))}
              </div>
            )}
            <div className={ch.setGrid}>
              {team.members.map((m, i) => (
                <button key={i} className={ch.setCard} onClick={() => navigate(`/champions/pokemon/${m.p}`)}>
                  <span className={ch.setHead}>
                    <span className={ch.miniImg}>
                      <PokemonImage id={m.p} kind="thumb" />
                    </span>
                    <span>
                      <strong>{pokemonName(core, m.p)}</strong>
                      <small>
                        {name(items, m.item)} · {name(abilities, m.ability)}
                        {m.nature ? ` · ${core.natures.find((n) => n.id === m.nature)?.n.fr}` : ''}
                      </small>
                    </span>
                  </span>
                  <span className={ch.setMoves}>
                    {m.moves.map((mv) => (
                      <span key={mv}>{moves?.find((x) => x.id === mv)?.n.fr ?? '…'}</span>
                    ))}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )
      })}
      <p className={ch.source}>Équipes publiques publiées par Limitless (play.limitlesstcg.com). Points de stats non publiés.</p>
    </>
  )
}
