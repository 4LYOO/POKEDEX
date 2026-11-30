import { useMemo, useState } from 'react'
import type { Core } from '../../data/schema'
import { useDataFile } from '../../data/hooks'
import { teamContext } from '../../team/context'
import type { Member, Team } from '../../team/model'
import { exportShowdown, importShowdown, type Named } from '../../team/showdown'
import { Sheet, sheetStyles as s } from '../ui/Sheet'
import tm from './team.module.css'

/** Export (copier) et import (coller) au format Pokémon Showdown. */
export function ShowdownSheet({
  core,
  team,
  mode,
  onImport,
  onClose,
}: {
  core: Core
  team: Team
  mode: 'export' | 'import'
  onImport: (members: Member[]) => void
  onClose: () => void
}) {
  const moves = useDataFile<Named[]>('moves.json')
  const items = useDataFile<Named[]>('items.json')
  const { rules } = teamContext(core, team)
  const [text, setText] = useState('')
  const [copied, setCopied] = useState(false)
  const [warnings, setWarnings] = useState<string[] | null>(null)
  const [close, setClose] = useState(0)
  const ready = !!moves && !!items

  const exported = useMemo(
    () => (ready ? exportShowdown(core, team.members, { moves: moves!, items: items! }, rules) : ''),
    [ready, core, team.members, moves, items, rules],
  )

  return (
    <Sheet title={mode === 'export' ? 'Exporter (Showdown)' : 'Importer (Showdown)'} onClose={onClose} closeSignal={close}>
      {mode === 'export' ? (
        <>
          <textarea className={tm.textarea} readOnly value={exported} rows={14} aria-label="Équipe au format Showdown" onFocus={(e) => e.target.select()} />
          <button
            className={s.primary}
            disabled={!exported}
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(exported)
                setCopied(true)
              } catch {
                setCopied(false)
              }
            }}
          >
            {copied ? 'Copié' : 'Copier le texte'}
          </button>
          <p className={tm.hint}>Noms en anglais, comme dans Pokémon Showdown. Les champs absents du jeu de l’équipe ne sont pas exportés.</p>
        </>
      ) : (
        <>
          <textarea
            className={tm.textarea}
            value={text}
            onChange={(e) => {
              setText(e.target.value)
              setWarnings(null)
            }}
            rows={14}
            placeholder={'Collez une équipe Showdown, par exemple :\n\nGarchomp @ Choice Scarf\nAbility: Rough Skin\nEVs: 252 Atk / 4 SpD / 252 Spe\nJolly Nature\n- Earthquake\n- Dragon Claw'}
            aria-label="Texte à importer"
          />
          <button
            className={s.primary}
            disabled={!ready || !text.trim()}
            onClick={() => {
              const res = importShowdown(core, text, { moves: moves!, items: items! }, rules)
              setWarnings(res.warnings)
              if (res.members.length) {
                onImport(res.members)
                if (!res.warnings.length) setClose((n) => n + 1)
              }
            }}
          >
            Importer et remplacer l'équipe
          </button>
          {warnings && warnings.length > 0 && (
            <div className={tm.warnings}>
              <span className="readout">Éléments non reconnus</span>
              {warnings.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
          )}
          <p className={tm.hint}>Les noms anglais et français sont acceptés. Les membres actuels sont remplacés (annulable).</p>
        </>
      )}
    </Sheet>
  )
}
