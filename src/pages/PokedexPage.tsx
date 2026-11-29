import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MOCK_POKEMON, pad } from '../data/mock'
import { typeColor } from '../data/types'
import { normalize } from '../lib/text'
import { useSettings } from '../state/settings'
import { Ball } from '../components/balls/Ball'
import { TypeChip } from '../components/ui/TypeChip'
import { IconFilter, IconGrid, IconList, IconSearch } from '../components/icons'
import styles from './pages.module.css'

const CHIPS = ['Région', 'Type', 'Génération', 'Talent', 'Attaque', 'Stats', 'Statut']

export function PokedexPage() {
  const { settings, update } = useSettings()
  const navigate = useNavigate()
  const [query, setQuery] = useState('')

  const results = useMemo(() => {
    const q = normalize(query)
    if (!q) return MOCK_POKEMON
    return MOCK_POKEMON.filter(
      (p) => normalize(p.fr).includes(q) || normalize(p.en).includes(q) || String(p.id).includes(q),
    )
  }, [query])

  const isGrid = settings.listView === 'grid'
  const open = (id: number) => navigate(`/pokedex/maquette/${id}`)

  return (
    <>
      <div className={`glass ${styles.notice}`}>
        <span className={styles.noticeDot} aria-hidden />
        Maquette de l'étape 1 : 8 Pokémon d'exemple. Les vraies données arrivent à l'étape 2.
      </div>

      <div className={styles.toolbar}>
        <label className={`glass ${styles.search}`}>
          <IconSearch />
          <input
            type="search"
            placeholder="Nom, numéro…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            enterKeyHint="search"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
          />
        </label>
        <button
          className={`glass ${styles.iconButton}`}
          onClick={() => update('listView', isGrid ? 'list' : 'grid')}
          aria-label={isGrid ? 'Afficher en liste' : 'Afficher en grille'}
        >
          {isGrid ? <IconList /> : <IconGrid />}
        </button>
      </div>

      <div className={styles.chips}>
        <button className={`glass ${styles.chip}`} data-active>
          <IconFilter /> Filtres
        </button>
        {CHIPS.map((c) => (
          <button key={c} className={`glass ${styles.chip}`}>
            {c}
          </button>
        ))}
      </div>

      <p className={styles.count}>
        {results.length} Pokémon
      </p>

      {results.length === 0 ? (
        <div className={`glass ${styles.empty}`}>
          <Ball kind="poke" size={56} />
          <h2>Aucun résultat</h2>
          <p>Aucun Pokémon ne correspond à « {query} ».</p>
          <button className={`glass ${styles.secondary}`} onClick={() => setQuery('')}>
            Effacer la recherche
          </button>
        </div>
      ) : isGrid ? (
        <div className={styles.grid}>
          {results.map((p) => (
            <button
              key={p.id}
              className={`glass ${styles.card}`}
              style={{ ['--t' as string]: typeColor(p.types[0]) }}
              onClick={() => open(p.id)}
            >
              <div className={styles.art}>
                <Ball kind="poke" size="100%" className={styles.artGhost} />
              </div>
              <span className={`num ${styles.cardNum}`}>n° {pad(p.id)}</span>
              <span className={styles.cardName}>
                {p.fr}
                {settings.showEnglish && p.en !== p.fr && <span className="en">{p.en}</span>}
              </span>
              <span className={styles.types}>
                {p.types.map((t) => (
                  <TypeChip key={t} type={t} size="sm" />
                ))}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className={`glass ${styles.list}`}>
          {results.map((p) => (
            <button
              key={p.id}
              className={styles.listRow}
              style={{ ['--t' as string]: typeColor(p.types[0]) }}
              onClick={() => open(p.id)}
            >
              <span className={styles.listSprite}>
                <Ball kind="poke" size={28} className={styles.artGhost} />
              </span>
              <span className={styles.listMain}>
                <span className={styles.listName}>
                  <span className="num">{pad(p.id)}</span> {p.fr}{' '}
                  {settings.showEnglish && p.en !== p.fr && <span className="en">{p.en}</span>}
                </span>
                <span className={styles.types}>
                  {p.types.map((t) => (
                    <TypeChip key={t} type={t} size="sm" />
                  ))}
                </span>
              </span>
              <span className={styles.listTotal}>{p.stats.reduce((a, b) => a + b, 0)}</span>
            </button>
          ))}
        </div>
      )}
    </>
  )
}
