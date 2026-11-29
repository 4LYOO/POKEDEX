import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MOCK_POKEMON, pad } from '../data/mock'
import { typeColor } from '../data/types'
import { normalize } from '../lib/text'
import { imageUrl } from '../data/store'
import { useSettings } from '../state/settings'
import { Ball } from '../components/balls/Ball'
import { TypeChip } from '../components/ui/TypeChip'
import { IconFilter, IconGrid, IconList } from '../components/icons'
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
      {/* Barre d'état de l'appareil */}
      <div className={`glass hud ${styles.status}`}>
        <span className="readout">
          <span className="led" data-color="blue" aria-hidden />
          Base de données
        </span>
        <span className={styles.statusText}>Maquette : 8 Pokémon d'exemple. La liste complète arrive à l'étape 3.</span>
      </div>

      <div className={styles.toolbar}>
        <label className={`glass ${styles.search}`}>
          <span className={styles.searchLens} aria-hidden />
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
        <span className="readout">
          <span className="led" aria-hidden />
          Scan · {results.length} {results.length > 1 ? 'entrées' : 'entrée'}
        </span>
        <span className={styles.countLine} aria-hidden />
      </p>

      {results.length === 0 ? (
        <div className={`glass hud ${styles.empty}`}>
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
              className={`glass hud ${styles.card}`}
              style={{ ['--t' as string]: typeColor(p.types[0]) }}
              onClick={() => open(p.id)}
            >
              <div className={`display ${styles.art}`}>
                <img className={styles.artImg} src={imageUrl('art', p.id)} alt="" loading="lazy" decoding="async" />
              </div>
              <span className={`readout ${styles.cardNum}`}>N° {pad(p.id)}</span>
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
        <div className={`glass hud ${styles.list}`}>
          {results.map((p) => (
            <button
              key={p.id}
              className={styles.listRow}
              style={{ ['--t' as string]: typeColor(p.types[0]) }}
              onClick={() => open(p.id)}
            >
              <span className={`display ${styles.listSprite}`}>
                <img className={styles.listImg} src={imageUrl('thumb', p.id)} alt="" loading="lazy" decoding="async" />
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
