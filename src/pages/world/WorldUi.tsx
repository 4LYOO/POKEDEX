import { useData } from '../../data/store'
import { WORLD_GAMES } from '../../world/world'
import w from './world.module.css'

/** Sélecteur de jeu des pages « monde » (jeux couverts uniquement). */
export function WorldGamePicker({ value, onChange }: { value: string; onChange: (g: string) => void }) {
  const { core } = useData()
  return (
    <label className={w.picker}>
      <span className="readout">Jeu</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label="Jeu">
        {WORLD_GAMES.map((g) => (
          <option key={g} value={g}>
            {core?.games.find((x) => x.key === g)?.n.fr ?? g}
          </option>
        ))}
      </select>
    </label>
  )
}

export function WorldSource() {
  return <p className={w.source}>Source : Poképédia (www.pokepedia.fr, licence CC BY-NC-SA), données enregistrées dans l’appli.</p>
}
