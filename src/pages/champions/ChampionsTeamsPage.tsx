import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useData } from '../../data/store'
import { FORMAT_LABELS, type Team } from '../../team/model'
import { createTeam, useTeams } from '../../team/store'
import { BackTo, FormatSwitch, pokemonName, useChampionsFormat } from '../../champions/ui'
import { useBallTransition } from '../../components/BallTransition'
import { BallLoader } from '../../components/BallLoader'
import { PokemonImage } from '../../components/pokedex/PokemonImage'
import { PageTitle } from '../../components/ui/PageTitle'
import { IconChevronRight, IconMore } from '../../components/icons'
import { TeamMenu } from '../TeamsPage'
import tm from '../../components/team/team.module.css'
import styles from '../pages.module.css'
import ch from '../champions.module.css'

/** Mes équipes Champions, par format (double 4v4 / simple 3v3). */
export function ChampionsTeamsPage() {
  const { core } = useData()
  const teams = useTeams()
  const navigate = useNavigate()
  const ballTransition = useBallTransition()
  const [format, setFormat] = useChampionsFormat()
  const [menu, setMenu] = useState<Team | null>(null)

  if (!core || !teams) return <BallLoader label="Chargement des équipes…" />
  const list = teams.filter((t) => t.gameKey === 'champions' && (t.format ?? 'doubles') === format).sort((a, b) => b.updatedAt - a.updatedAt)
  const other = teams.filter((t) => t.gameKey === 'champions' && (t.format ?? 'doubles') !== format).length

  const create = async () => {
    const team = await createTeam('champions', undefined, format)
    ballTransition(() => navigate(`/equipes/${team.id}`))
  }

  return (
    <>
      <BackTo to="/champions" />
      <PageTitle code="04.1">Team Builder</PageTitle>
      <p className={styles.subtitle}>Vos équipes Champions. Dans l’éditeur : conseils de la méta, sets les plus joués et partenaires suggérés.</p>
      <FormatSwitch value={format} onChange={setFormat} />
      <button className={styles.primary} style={{ width: '100%' }} onClick={create}>
        Nouvelle équipe · {FORMAT_LABELS[format]}
      </button>

      {list.length === 0 ? (
        <div className={`glass hud ${styles.empty}`} style={{ marginTop: 'var(--s-4)' }}>
          <h2>Aucune équipe dans ce format</h2>
          <p>
            Créez-en une, ou ajoutez un Pokémon depuis la tier list avec son set le plus joué.
            {other ? ` ${other} équipe${other > 1 ? 's' : ''} dans l’autre format.` : ''}
          </p>
        </div>
      ) : (
        <div className={ch.teamList}>
          {list.map((t) => (
            <div key={t.id} className={`glass hud ${ch.teamRow}`}>
              <button className={ch.teamCard} onClick={() => ballTransition(() => navigate(`/equipes/${t.id}`))}>
                <span className={ch.tourMain}>
                  <strong>{t.name}</strong>
                  <span className={ch.desc}>
                    {t.members.length}/6 · {t.members.map((m) => pokemonName(core, m.mega ?? m.pokemonId)).join(', ') || 'vide'}
                  </span>
                  <span className={ch.miniTeam}>
                    {t.members.map((m) => (
                      <span key={m.uid} className={ch.miniImg}>
                        <PokemonImage id={m.mega ?? m.pokemonId} kind="thumb" />
                      </span>
                    ))}
                  </span>
                </span>
                <IconChevronRight />
              </button>
              <button className={tm.menuButton} onClick={() => setMenu(t)} aria-label={`Actions pour ${t.name} (renommer, dupliquer, supprimer)`}>
                <IconMore />
              </button>
            </div>
          ))}
        </div>
      )}
      {menu && <TeamMenu reorder={false} team={menu} teams={list} onClose={() => setMenu(null)} onOpen={() => ballTransition(() => navigate(`/equipes/${menu.id}`))} />}
    </>
  )
}
