import { useNavigate, useParams } from 'react-router-dom'
import { findGame } from '../data/games'
import { useData } from '../data/store'
import { ListStateProvider } from '../state/listState'
import { teamContext, useTeamAllowed } from '../team/context'
import { newMember } from '../team/newMember'
import { setMember, useTeam } from '../team/store'
import { BallLoader } from '../components/BallLoader'
import { IconBack } from '../components/icons'
import { PokedexList } from './PokedexPage'
import styles from './pages.module.css'
import tm from '../components/team/team.module.css'

/** Choix d'un membre : la liste du Pokédex (recherche, filtres, tris), restreinte par les contraintes de l'équipe. */
export function TeamPickerPage() {
  const { id, index } = useParams()
  const slot = Number(index)
  const team = useTeam(id)
  const { core } = useData()
  const navigate = useNavigate()
  const allowed = useTeamAllowed(core, team, slot)

  if (!core || team === undefined || (team && !allowed)) return <BallLoader label="Préparation de la liste…" />
  if (!team) return <p>Équipe introuvable.</p>
  const { ctx, rules } = teamContext(core, team)

  return (
    <ListStateProvider>
      <div className={tm.teamTop}>
        <button className={`glass ${styles.iconButton}`} onClick={() => navigate(-1)} aria-label="Retour">
          <IconBack />
        </button>
        <span className="readout">
          Choisir le membre {slot + 1} · {team.gameKey === 'all' ? 'Tous les jeux' : findGame(core, team.gameKey)?.n.fr}
        </span>
      </div>
      <PokedexList
        core={core}
        pick={{
          ctx,
          allowed: allowed!,
          onPick: async (pokemonId) => {
            const member = newMember(core, pokemonId, rules)
            await setMember(team, slot, member)
            navigate(`/equipes/${team.id}/membre/${slot}`, { replace: true })
          },
        }}
      />
    </ListStateProvider>
  )
}
