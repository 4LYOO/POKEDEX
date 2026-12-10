import { useNavigate } from 'react-router-dom'
import type { Core } from '../../data/schema'
import { ccTeamUrl, memberFromCC, tagLabel, type CCTeam } from '../../champions/coupcritique'
import { createTeam, updateTeam } from '../../team/store'
import { useBallTransition } from '../BallTransition'
import { PokemonImage } from '../pokedex/PokemonImage'
import s from './partners.module.css'

/** Import d'une équipe Coup Critique complète (points de stats compris) dans une nouvelle équipe. */
export function useImportCC(core: Core) {
  const navigate = useNavigate()
  const ballTransition = useBallTransition()
  return async (t: CCTeam) => {
    const created = await createTeam('champions', `${t.name.slice(0, 32)} · Coup Critique`, t.format)
    await updateTeam(created.id, { members: t.members.map((m) => memberFromCC(core, m)) })
    ballTransition(() => navigate(`/equipes/${created.id}`))
  }
}

/** Ligne d'équipe Coup Critique : titre, auteur, archétypes, Pokémon (ceux de `shared` cerclés), import et lien. */
export function CCTeamRow({ team: t, shared = [], onImport }: { team: CCTeam; shared?: number[]; onImport: (t: CCTeam) => void }) {
  const others = shared.length ? t.members.map((m) => m.p).filter((p) => !shared.includes(p)) : t.members.map((m) => m.p)
  return (
    <div className={s.simRow}>
      <span className={s.simHead}>
        <strong>« {t.name} »</strong>
        {t.certified && <span className={s.certified}>Certifiée</span>}
        <small>
          par {t.author} · {new Date(`${t.date}T12:00:00`).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
          {t.favorites > 0 && ` · ${t.favorites} favori${t.favorites > 1 ? 's' : ''}`}
        </small>
      </span>
      {t.tags.length > 0 && (
        <span className={s.tags}>
          {t.tags.map((tag) => (
            <span key={tag} className={s.tag} data-kind="community">
              {tagLabel(tag)}
            </span>
          ))}
        </span>
      )}
      <span className={s.simMons}>
        {shared.map((id, i) => (
          <span key={`s${i}`} className={s.mini} data-shared>
            <PokemonImage id={id} kind="thumb" />
          </span>
        ))}
        {others.map((id, i) => (
          <span key={`o${i}`} className={s.mini}>
            <PokemonImage id={id} kind="thumb" />
          </span>
        ))}
      </span>
      <span className={s.actions} style={{ padding: 0 }}>
        <button className={`glass ${s.secondary}`} onClick={() => onImport(t)}>
          Importer
        </button>
        <a className={`glass ${s.secondary} ${s.link}`} href={ccTeamUrl(t.id)} target="_blank" rel="noopener noreferrer">
          Voir sur Coup Critique
        </a>
      </span>
    </div>
  )
}
