import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { findGame, genLabel, mainGamesByGen, otherGames } from '../data/games'
import { useListState } from '../state/listState'
import { useData } from '../data/store'
import { typesInGen } from '../data/logic'
import { typeKey } from '../data/types'
import { useUndo } from '../state/undo'
import { MAX_MEMBERS, type Team } from '../team/model'
import { teamContext } from '../team/context'
import type { GameRules } from '../team/rules'
import { updateTeam, useTeam } from '../team/store'
import { BallLoader } from '../components/BallLoader'
import { PokemonVisual } from '../components/pokedex/PokemonImage'
import { TypeChip } from '../components/ui/TypeChip'
import { Toggle } from '../components/ui/Toggle'
import { Sheet, sheetStyles as s } from '../components/ui/Sheet'
import { IconBack } from '../components/icons'
import { useDataFile } from '../data/hooks'
import { spriteForGame, useMedia } from '../data/media'
import type { Names } from '../data/schema'
import { TeamAnalysis } from '../components/team/Analysis'
import { ChampionsPanel } from '../components/team/ChampionsPanel'
import { FORMAT_LABELS, type ChampionsFormat } from '../team/model'
import px from '../components/pokedex/pokedex.module.css'
import { ShowdownSheet } from '../components/team/ShowdownSheet'
import type { MoveData } from '../data/fiche'
import styles from './pages.module.css'
import tm from '../components/team/team.module.css'

type Named = { id: number; n: Names; cat?: string }

export function TeamPage() {
  const { id } = useParams()
  const team = useTeam(id)
  const { core } = useData()
  const navigate = useNavigate()
  const undo = useUndo()
  const { filters: pokedexFilters } = useListState()
  const [settingsOpen, setSettingsOpen] = useState(false)
  const moves = useDataFile<MoveData[]>('moves.json')
  const [showdown, setShowdown] = useState<null | 'export' | 'import'>(null)
  const items = useDataFile<Named[]>('items.json')
  const media = useMedia()

  if (team === undefined || !core) return <BallLoader label="Chargement de l’équipe…" />
  if (team === null)
    return (
      <div className={`glass hud ${styles.empty}`}>
        <h2>Équipe introuvable</h2>
        <button className={styles.primary} onClick={() => navigate('/equipes')}>
          Retour aux équipes
        </button>
      </div>
    )

  const { ctx, rules } = teamContext(core, team)
  const gameName = team.gameKey === 'all' ? 'Tous les jeux' : (findGame(core, team.gameKey)?.n.fr ?? team.gameKey)
  const name = (list: Named[] | null | undefined, id: number | null) => (id === null ? null : (list?.find((x) => x.id === id)?.n.fr ?? null))

  return (
    <>
      <div className={tm.teamTop}>
        <button
          className={`glass ${styles.iconButton}`}
          onClick={() => navigate(team.gameKey === 'champions' ? '/champions/equipes' : '/equipes')}
          aria-label="Retour aux équipes"
        >
          <IconBack />
        </button>
        <button className={`glass ${tm.settingsButton}`} onClick={() => setSettingsOpen(true)}>
          Réglages de l'équipe
        </button>
      </div>

      <div className={tm.teamTitle}>
        <span className="readout">
          <span className="led" data-color="blue" aria-hidden />
          {gameName}
        </span>
        <h1 className={styles.title}>{team.name}</h1>
        <RulesNote rules={rules} gameKey={team.gameKey} />
        {team.gameKey === 'champions' && (
          <div className={px.segment} role="radiogroup" aria-label="Format">
            {(Object.keys(FORMAT_LABELS) as ChampionsFormat[]).map((f) => (
              <button key={f} role="radio" aria-checked={(team.format ?? 'doubles') === f} onClick={() => updateTeam(team.id, { format: f })}>
                {FORMAT_LABELS[f]}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className={tm.slots}>
        {Array.from({ length: MAX_MEMBERS }, (_, i) => {
          const m = team.members[i]
          if (!m)
            return i === team.members.length ? (
              <button key={i} className={`glass hud ${tm.emptySlot}`} onClick={() => navigate(`/equipes/${team.id}/choisir/${i}`)}>
                <span className={tm.plus}>+</span>
                Ajouter un Pokémon
              </button>
            ) : (
              <div key={i} className={`glass ${tm.slotPlaceholder}`} aria-hidden />
            )
          const p = core.pokemon.find((x) => x.id === m.pokemonId)
          if (!p) return null
          const sp = core.species.find((x) => x.id === p.sp)!
          const shownId = m.mega ?? p.id
          const shown = core.pokemon.find((x) => x.id === shownId) ?? p
          const sprite = media && ctx.game ? spriteForGame(media, ctx.game.key, shownId, m.shiny, '', false) : null
          const types = typesInGen(shown, ctx.gen)
          return (
            <button key={m.uid} className={`glass hud ${tm.memberCard}`} onClick={() => navigate(`/equipes/${team.id}/membre/${i}`)}>
              <span className={`display ${tm.memberImg}`}>
                <PokemonVisual id={shownId} kind="art" sprite={sprite ? { url: sprite.url, pixel: sprite.pixel } : null} className={tm.memberArt} />
              </span>
              <span className={tm.memberInfo}>
                <span className={tm.memberName}>
                  {m.nickname || (p.def ? sp.n.fr : (p.n?.fr ?? sp.n.fr))}
                  <span className="readout"> Niv. {m.level}</span>
                </span>
                <span className={tm.chips}>
                  {types.map((t) => (
                    <TypeChip key={t} type={typeKey(t)} size="sm" />
                  ))}
                  {rules.tera && m.tera !== null && <span className={tm.tera}>Téra {core.types.find((t) => t.id === m.tera)?.n.fr}</span>}
                </span>
                {(rules.items || rules.abilities) && (
                  <span className={tm.memberMeta}>
                    {[rules.abilities && m.ability !== null ? core.abilityNames[m.ability]?.fr : null, rules.items ? name(items, m.item) : null]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </span>
                )}
                <span className={tm.moves}>
                  {m.moves.map((mv, k) => (
                    <span key={k} className={tm.move} data-empty={mv === null || undefined}>
                      {mv === null ? '—' : (name(moves, mv) ?? '…')}
                    </span>
                  ))}
                </span>
              </span>
            </button>
          )
        })}
      </div>

      <div className={tm.actions}>
        <button className={`glass ${tm.actionButton}`} onClick={() => setShowdown('export')} disabled={!team.members.length}>
          Exporter (Showdown)
        </button>
        <button className={`glass ${tm.actionButton}`} onClick={() => setShowdown('import')}>
          Importer (Showdown)
        </button>
      </div>

      {team.gameKey === 'champions' && <ChampionsPanel core={core} team={team} moves={moves} items={items} />}

      <h2 className={styles.sectionTitle}>Analyse de l’équipe</h2>
      <TeamAnalysis core={core} team={team} moves={moves} />

      {showdown && (
        <ShowdownSheet
          core={core}
          team={team}
          mode={showdown}
          onClose={() => setShowdown(null)}
          onImport={async (members) => {
            const before = team.members
            await updateTeam(team.id, { members })
            undo('Équipe importée', () => updateTeam(team.id, { members: before }))
          }}
        />
      )}

      {settingsOpen && (
        <TeamSettings
          team={team}
          onClose={() => setSettingsOpen(false)}
          pokedexFilters={pokedexFilters}
          onRemoveAll={async () => {
            const before = team.members
            await updateTeam(team.id, { members: [] })
            undo('Équipe vidée', () => updateTeam(team.id, { members: before }))
          }}
        />
      )}
    </>
  )
}

/** Ce que le jeu n'a pas (cahier des charges, section 4.6). */
function RulesNote({ rules, gameKey }: { rules: GameRules; gameKey: string }) {
  if (gameKey === 'all') return <p className={tm.rules}>Aucune restriction : tous les Pokémon, attaques du jeu le plus récent.</p>
  const missing = [!rules.abilities && 'talents', !rules.items && 'objets tenus', !rules.natures && 'natures'].filter(Boolean)
  const extra = [rules.tera && 'Téracristal', rules.mega && 'Méga-Évolution', rules.gmax && 'Gigamax'].filter(Boolean)
  const training = { ev: 'EV et IV', statexp: 'DV et stat exp', av: 'AV', effort: "niveaux d’effort", sp: 'points de stats (66, 32 par stat), niveau 50' }[rules.training]
  return (
    <p className={tm.rules}>
      {missing.length > 0 && `Pas de ${missing.join(', ')} dans ce jeu. `}
      Entraînement : {training}.{extra.length > 0 && ` Mécanique : ${extra.join(', ')}.`}
    </p>
  )
}

const tagsToText = (tags: string[]) => tags.join(', ')
const textToTags = (text: string) => [...new Set(text.split(',').map((t) => t.trim()).filter(Boolean))]

/** Réglages : nom, jeu, étiquettes, contraintes cumulables. */
function TeamSettings({
  team,
  onClose,
  pokedexFilters,
  onRemoveAll,
}: {
  team: Team
  onClose: () => void
  pokedexFilters: Team['constraints']['filters']
  onRemoveAll: () => void
}) {
  const { core } = useData()
  const [name, setName] = useState(team.name)
  const [tags, setTags] = useState(tagsToText(team.tags))
  const c = team.constraints
  const set = (patch: Partial<Team['constraints']>) => updateTeam(team.id, { constraints: { ...c, ...patch } })
  if (!core) return null
  const save = () => updateTeam(team.id, { name: name.trim() || team.name, tags: textToTags(tags) })

  return (
    <Sheet
      title="Réglages de l’équipe"
      onClose={() => {
        void save()
        onClose()
      }}
    >
      <h3 className={s.title}>Nom</h3>
      <input className={s.input} value={name} onChange={(e) => setName(e.target.value)} onBlur={save} maxLength={40} aria-label="Nom" />

      <h3 className={s.title}>Étiquettes</h3>
      <input
        className={s.input}
        value={tags}
        onChange={(e) => setTags(e.target.value)}
        onBlur={save}
        placeholder="Ex. Ligue, Monotype, Favorites (séparées par des virgules)"
        aria-label="Étiquettes"
      />

      <h3 className={s.title}>Jeu de l’équipe</h3>
      <select
        className={`${s.input} ${tm.select}`}
        value={team.gameKey}
        onChange={(e) => updateTeam(team.id, { gameKey: e.target.value })}
        aria-label="Jeu de l’équipe"
      >
        <option value="all">Tous les jeux (aucune restriction)</option>
        {mainGamesByGen(core).map(([gen, games]) => (
          <optgroup key={gen} label={genLabel(gen)}>
            {games.map((g) => (
              <option key={g.key} value={g.key}>
                {g.n.fr}
              </option>
            ))}
          </optgroup>
        ))}
        <optgroup label="Autres jeux">
          {otherGames(core).map((g) => (
            <option key={g.key} value={g.key}>
              {g.n.fr}
            </option>
          ))}
        </optgroup>
      </select>
      {team.members.length > 0 && <p className={tm.hint}>Changer de jeu conserve les membres ; vérifiez ensuite leurs attaques et objets.</p>}

      <h3 className={s.title}>Contraintes</h3>
      <div className={s.group}>
        <Toggle
          label="Pokédex régional uniquement"
          description="Seulement les Pokémon du Pokédex du jeu"
          checked={c.regionalOnly}
          disabled={team.gameKey === 'all'}
          onChange={(v) => set({ regionalOnly: v })}
        />
        <Toggle
          label="Reprendre les filtres du Pokédex"
          description={c.filters ? 'Filtres enregistrés (ex. monotype)' : 'Copie les filtres actifs de la liste'}
          checked={!!c.filters}
          onChange={(v) => set({ filters: v ? pokedexFilters : null })}
        />
        <Toggle label="Exclure les légendaires" checked={c.excludeLegendary} onChange={(v) => set({ excludeLegendary: v })} />
        <Toggle label="Exclure les fabuleux" checked={c.excludeMythical} onChange={(v) => set({ excludeMythical: v })} />
        <Toggle label="Exclure les paradoxes" checked={c.excludeParadox} onChange={(v) => set({ excludeParadox: v })} />
        <Toggle label="Pas de doublon d’espèce" checked={c.speciesClause} onChange={(v) => set({ speciesClause: v })} />
        <Toggle label="Pas de doublon d’objet" checked={c.itemClause} onChange={(v) => set({ itemClause: v })} />
      </div>
      <p className={tm.hint}>Les contraintes s’appliquent au choix des prochains membres.</p>

      {team.members.length > 0 && (
        <div className={s.group} style={{ marginTop: 'var(--s-4)' }}>
          <button className={`${s.row} ${tm.danger}`} onClick={onRemoveAll}>
            Retirer tous les membres
          </button>
        </div>
      )}
    </Sheet>
  )
}

