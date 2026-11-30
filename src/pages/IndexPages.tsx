import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { applyFilters, DEFAULT_FILTERS, DEFAULT_SORT } from '../data/filter'
import { moveCategory, moveInGame, type MoveData } from '../data/fiche'
import type { GameContext } from '../data/games'
import { useDataFile, useEntries, useGameContext, useLearnsets } from '../data/hooks'
import { pad } from '../data/labels'
import type { Core, Names } from '../data/schema'
import { useData } from '../data/store'
import { TYPE_NAMES, typeKey } from '../data/types'
import { normalize } from '../lib/text'
import { toggleFavorite, useFavorites } from '../state/personal'
import { abilitiesInGen } from '../data/fiche'
import { BallLoader } from '../components/BallLoader'
import { PokemonImage } from '../components/pokedex/PokemonImage'
import { PageTitle } from '../components/ui/PageTitle'
import { TypeChip } from '../components/ui/TypeChip'
import { IconBack, IconHeart } from '../components/icons'
import styles from './pages.module.css'
import ix from './index.module.css'

const CATEGORY: Record<number, string> = { 1: 'Statut', 2: 'Physique', 3: 'Spéciale' }
type Ability = { id: number; n: Names; gen: number; d?: string; dLang?: 'en' }
type Item = { id: number; key: string; n: Names; cat?: string; hold?: boolean; gens?: number[]; d?: string; dLang?: 'en' }

const Back = () => {
  const navigate = useNavigate()
  return (
    <button className={`glass ${styles.iconButton}`} onClick={() => navigate(-1)} aria-label="Retour" style={{ marginBottom: 'var(--s-3)' }}>
      <IconBack />
    </button>
  )
}

/** Jeu de référence pour « qui peut l'apprendre » : celui sélectionné, sinon le plus récent. */
function referenceGame(core: Core, ctx: GameContext) {
  if (ctx.game) return { key: ctx.game.parent ?? ctx.game.key, name: ctx.game.n.fr }
  const g = core.games.filter((x) => !x.parent && !x.spinOff && !x.japanOnly).sort((a, b) => b.order - a.order)[0]
  return { key: g.key, name: g.n.fr }
}

// ================================================================ Attaques

export function MovesIndexPage() {
  const { core } = useData()
  const ctx = useGameContext()
  const navigate = useNavigate()
  const moves = useDataFile<MoveData[]>('moves.json')
  const favorites = useFavorites('move')
  const [q, setQ] = useState('')
  const [type, setType] = useState<number | null>(null)
  const [cat, setCat] = useState<number | null>(null)
  const [sort, setSort] = useState<'name' | 'power' | 'acc' | 'pp'>('name')
  const [favOnly, setFavOnly] = useState(false)

  const list = useMemo(() => {
    if (!moves || !core || !ctx) return []
    const vgOrder = new Map(core.games.map((g) => [g.id, g.order]))
    const n = normalize(q)
    return moves
      .filter((m) => m.gen <= ctx.gen)
      .map((m) => {
        const mv = moveInGame(m, ctx.game ? ctx.maxOrder : Infinity, vgOrder)
        return { ...mv, c: moveCategory(mv, ctx.gen) }
      })
      .filter((m) => (!n || normalize(m.n.fr).includes(n) || normalize(m.n.en).includes(n)) && (type === null || m.t === type) && (cat === null || m.c === cat) && (!favOnly || favorites?.has(m.id)))
      .sort((a, b) => {
        const v = sort === 'power' ? (b.p ?? -1) - (a.p ?? -1) : sort === 'acc' ? (b.a ?? 101) - (a.a ?? 101) : sort === 'pp' ? (b.pp ?? 0) - (a.pp ?? 0) : 0
        return v || a.n.fr.localeCompare(b.n.fr, 'fr')
      })
  }, [moves, core, ctx, q, type, cat, sort, favOnly, favorites])

  if (!core || !ctx || moves === null) return <BallLoader label="Chargement des attaques…" />

  return (
    <>
      <Back />
      <PageTitle code="05.3">Attaques</PageTitle>
      <div className={ix.filters}>
        <input className={ix.search} placeholder="Rechercher une attaque" value={q} onChange={(e) => setQ(e.target.value)} autoCorrect="off" spellCheck={false} />
        <div className={ix.selects}>
          <select value={type ?? ''} onChange={(e) => setType(e.target.value ? Number(e.target.value) : null)} aria-label="Type">
            <option value="">Tous les types</option>
            {core.types
              .filter((t) => t.key !== 'stellar' && t.gen <= ctx.gen)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {TYPE_NAMES[typeKey(t.id)]?.fr}
                </option>
              ))}
          </select>
          <select value={cat ?? ''} onChange={(e) => setCat(e.target.value ? Number(e.target.value) : null)} aria-label="Catégorie">
            <option value="">Toutes catégories</option>
            <option value="2">Physique</option>
            <option value="3">Spéciale</option>
            <option value="1">Statut</option>
          </select>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Tri">
            <option value="name">Tri : nom</option>
            <option value="power">Tri : puissance</option>
            <option value="acc">Tri : précision</option>
            <option value="pp">Tri : PP</option>
          </select>
          <button className={ix.favToggle} aria-pressed={favOnly} onClick={() => setFavOnly((v) => !v)}>
            Favoris
          </button>
        </div>
      </div>
      <p className={ix.count}>
        <span className="readout">
          {list.length} attaques{ctx.game ? ` · ${ctx.game.n.fr}` : ''}
        </span>
      </p>
      <div className={`glass hud ${ix.list}`}>
        {list.map((m) => (
          <button key={m.id} className={ix.row} onClick={() => navigate(`/index/attaques/${m.id}`)}>
            <span className={ix.rowMain}>
              <span className={ix.rowName}>
                {m.n.fr} {m.n.en !== m.n.fr && <span className="en">{m.n.en}</span>}
                {favorites?.has(m.id) && <span className={ix.favDot} aria-label="Favori" />}
              </span>
              <span className={ix.rowMeta}>
                {CATEGORY[m.c ?? 0] ?? '—'} · Puiss. {m.p ?? '—'} · Préc. {m.a ?? '—'} · PP {m.pp ?? '—'}
              </span>
            </span>
            <TypeChip type={typeKey(m.t)} size="sm" />
          </button>
        ))}
      </div>
    </>
  )
}

export function MoveDetailPage() {
  const { id } = useParams()
  const { core } = useData()
  const ctx = useGameContext()
  const navigate = useNavigate()
  const moves = useDataFile<MoveData[]>('moves.json')
  const favorites = useFavorites('move')
  const ref = core && ctx ? referenceGame(core, ctx) : null
  const { data: learnsets } = useLearnsets(ref ? [ref.key] : [])

  if (!core || !ctx || moves === null) return <BallLoader label="Chargement…" />
  const raw = moves?.find((m) => m.id === Number(id))
  if (!raw) return <p>Attaque inconnue.</p>
  const vgOrder = new Map(core.games.map((g) => [g.id, g.order]))
  const m = moveInGame(raw, ctx.game ? ctx.maxOrder : Infinity, vgOrder)
  const cat = moveCategory(m, ctx.gen)
  const fav = !!favorites?.has(m.id)
  const targets = core.labels.targets as Record<number, Names>
  const vgName = (vg: number) => core.games.find((g) => g.id === vg)?.n.fr ?? '?'

  // Qui peut l'apprendre, et comment
  const learners = new Map<number, string[]>()
  for (const ls of learnsets ?? [])
    for (const [pid, list] of Object.entries(ls.p))
      for (const [mid, method, lvl] of list) {
        if (mid !== m.id) continue
        const how = method === 1 ? (lvl ? `Niv. ${lvl}` : 'Évolution') : method === 4 ? (ls.m[mid] ?? 'CT') : method === 2 ? 'Reproduction' : method === 3 ? 'Tuteur' : 'Autre'
        learners.set(Number(pid), [...new Set([...(learners.get(Number(pid)) ?? []), how])])
      }
  const learnerList = [...learners.entries()]
    .map(([pid, how]) => ({ p: core.pokemon.find((x) => x.id === pid)!, how }))
    .filter((x) => x.p)
    .sort((a, b) => a.p.sp - b.p.sp || a.p.id - b.p.id)

  return (
    <div style={{ ['--t' as string]: `var(--type-${typeKey(m.t)})` }}>
      <Back />
      <div className={`glass hud ${ix.hero}`}>
        <div className={ix.heroTop}>
          <div>
            <span className="readout">Attaque · {m.gen}e génération</span>
            <h1>{m.n.fr}</h1>
            {m.n.en !== m.n.fr && <span className="en">{m.n.en}</span>}
          </div>
          <button className={ix.heart} aria-pressed={fav} onClick={() => toggleFavorite('move', m.id)} aria-label={fav ? 'Retirer des favoris' : 'Ajouter aux favoris'}>
            <IconHeart />
          </button>
        </div>
        <div className={ix.facts}>
          <span>
            <TypeChip type={typeKey(m.t)} size="sm" />
          </span>
          <span>{CATEGORY[cat ?? 0] ?? '—'}</span>
          <span>Puissance {m.p ?? '—'}</span>
          <span>Précision {m.a ?? '—'}</span>
          <span>PP {m.pp ?? '—'}</span>
          {m.pr ? <span>Priorité {m.pr > 0 ? `+${m.pr}` : m.pr}</span> : null}
          {m.tg && targets?.[m.tg] && <span>Cible : {targets[m.tg].fr}</span>}
        </div>
        {m.d && (
          <p className={ix.desc}>
            {m.d}
            {m.dLang === 'en' && <span className={ix.muted}> (en anglais)</span>}
          </p>
        )}
        {m.e && <p className={ix.effect}>Effet (PokéAPI, en anglais) : {m.e}</p>}
        {raw.ch && raw.ch.length > 0 && (
          <div className={ix.history}>
            <span className="readout">Historique</span>
            {raw.ch.map((c, i) => (
              <span key={i}>
                Avant {vgName(c.before)} :{' '}
                {[c.p !== undefined && `puissance ${c.p}`, c.a !== undefined && `précision ${c.a}`, c.pp !== undefined && `PP ${c.pp}`, c.t !== undefined && `type ${TYPE_NAMES[typeKey(c.t)]?.fr}`]
                  .filter(Boolean)
                  .join(', ')}
              </span>
            ))}
          </div>
        )}
      </div>

      <h2 className={styles.sectionTitle}>Qui peut l'apprendre · {ref?.name}</h2>
      {learnsets === null ? (
        <BallLoader size={32} />
      ) : learnerList.length === 0 ? (
        <p className={styles.subtitle}>Aucun Pokémon ne l'apprend dans ce jeu (ou données indisponibles).</p>
      ) : (
        <div className={`glass hud ${ix.list}`}>
          {learnerList.map(({ p, how }) => {
            const s = core.species.find((x) => x.id === p.sp)!
            return (
              <button key={p.id} className={ix.row} onClick={() => navigate(`/pokemon/${p.id}`)}>
                <span className={`display ${ix.thumb}`}>
                  <PokemonImage id={p.id} kind="thumb" />
                </span>
                <span className={ix.rowMain}>
                  <span className={ix.rowName}>
                    <span className="num">{pad(s.id)}</span> {p.def ? s.n.fr : (p.n?.fr ?? s.n.fr)}
                  </span>
                  <span className={ix.rowMeta}>{how.join(' · ')}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
  )
}

// ================================================================ Talents

export function AbilitiesIndexPage() {
  const navigate = useNavigate()
  const abilities = useDataFile<Ability[]>('abilities.json')
  const [q, setQ] = useState('')
  if (abilities === null) return <BallLoader label="Chargement des talents…" />
  const n = normalize(q)
  const list = (abilities ?? [])
    .filter((a) => !n || normalize(a.n.fr).includes(n) || normalize(a.n.en).includes(n) || normalize(a.d ?? '').includes(n))
    .sort((a, b) => a.n.fr.localeCompare(b.n.fr, 'fr'))
  return (
    <>
      <Back />
      <PageTitle code="05.4">Talents</PageTitle>
      <div className={ix.filters}>
        <input className={ix.search} placeholder="Rechercher (nom ou effet)" value={q} onChange={(e) => setQ(e.target.value)} autoCorrect="off" spellCheck={false} />
      </div>
      <p className={ix.count}>
        <span className="readout">{list.length} talents</span>
      </p>
      <div className={`glass hud ${ix.list}`}>
        {list.map((a) => (
          <button key={a.id} className={ix.row} onClick={() => navigate(`/index/talents/${a.id}`)}>
            <span className={ix.rowMain}>
              <span className={ix.rowName}>
                {a.n.fr} {a.n.en !== a.n.fr && <span className="en">{a.n.en}</span>}
              </span>
              <span className={`${ix.rowMeta} ${ix.clamp}`}>{a.d ?? 'Description non disponible.'}</span>
            </span>
          </button>
        ))}
      </div>
    </>
  )
}

export function AbilityDetailPage() {
  const { id } = useParams()
  const { core } = useData()
  const ctx = useGameContext()
  const entries = useEntries()
  const navigate = useNavigate()
  const abilities = useDataFile<Ability[]>('abilities.json')
  const aid = Number(id)
  const rows = useMemo(
    () =>
      ctx
        ? applyFilters({
            entries,
            filters: { ...DEFAULT_FILTERS, ability: aid, forms: { mega: true, regional: true, gmax: true, other: true } },
            sort: DEFAULT_SORT,
            ctx,
            moveLearners: null,
          })
        : [],
    [entries, ctx, aid],
  )
  if (!core || !ctx || abilities === null) return <BallLoader label="Chargement…" />
  const a = abilities?.find((x) => x.id === aid)
  if (!a) return <p>Talent inconnu.</p>

  return (
    <>
      <Back />
      <div className={`glass hud ${ix.hero}`}>
        <span className="readout">Talent · {a.gen}e génération</span>
        <h1>{a.n.fr}</h1>
        {a.n.en !== a.n.fr && <span className="en">{a.n.en}</span>}
        <p className={ix.desc}>
          {a.d ?? 'Description non disponible.'}
          {a.dLang === 'en' && <span className={ix.muted}> (en anglais)</span>}
        </p>
      </div>
      <h2 className={styles.sectionTitle}>
        Pokémon ayant ce talent ({rows.length}){ctx.game ? ` · ${ctx.game.n.fr}` : ''}
      </h2>
      <div className={`glass hud ${ix.list}`}>
        {rows.map((r) => {
          const hidden = abilitiesInGen(r.e.p, ctx.gen).find(([x]) => x === aid)?.[1]
          return (
            <button key={r.e.p.id} className={ix.row} onClick={() => navigate(`/pokemon/${r.e.p.id}`)}>
              <span className={`display ${ix.thumb}`}>
                <PokemonImage id={r.e.p.id} kind="thumb" />
              </span>
              <span className={ix.rowMain}>
                <span className={ix.rowName}>
                  <span className="num">{pad(r.e.s.id)}</span> {r.e.name.fr}
                </span>
                {hidden && <span className={ix.rowMeta}>Talent caché</span>}
              </span>
            </button>
          )
        })}
      </div>
    </>
  )
}

// ================================================================ Objets

const ITEM_CATS: Record<string, string> = {
  'held-items': 'Objets tenus',
  choice: 'Objets Choix',
  'type-enhancement': 'Renforcement de type',
  'type-protection': 'Baies de résistance',
  'in-a-pinch': 'Baies de secours',
  'picky-healing': 'Baies de soin',
  'mega-stones': 'Méga-Gemmes',
  'z-crystals': 'Cristaux Z',
  plates: 'Plaques',
  memories: 'ROM',
  evolution: 'Évolution',
  'species-specific': 'Propres à une espèce',
  'bad-held-items': 'Objets handicapants',
  'effort-training': 'Entraînement',
  training: 'Entraînement',
  jewels: 'Joyaux',
  scarves: 'Foulards',
}

export function ItemsIndexPage() {
  const navigate = useNavigate()
  const items = useDataFile<Item[]>('items.json')
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('')
  if (items === null) return <BallLoader label="Chargement des objets…" />
  const n = normalize(q)
  const cats = [...new Set((items ?? []).map((i) => i.cat ?? ''))].filter(Boolean).sort((a, b) => (ITEM_CATS[a] ?? a).localeCompare(ITEM_CATS[b] ?? b, 'fr'))
  const list = (items ?? [])
    .filter((i) => (!n || normalize(i.n.fr).includes(n) || normalize(i.n.en).includes(n)) && (!cat || i.cat === cat))
    .sort((a, b) => a.n.fr.localeCompare(b.n.fr, 'fr'))
  return (
    <>
      <Back />
      <PageTitle code="05.5">Objets</PageTitle>
      <div className={ix.filters}>
        <input className={ix.search} placeholder="Rechercher un objet" value={q} onChange={(e) => setQ(e.target.value)} autoCorrect="off" spellCheck={false} />
        <div className={ix.selects}>
          <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Catégorie">
            <option value="">Toutes les catégories</option>
            {cats.map((c) => (
              <option key={c} value={c}>
                {ITEM_CATS[c] ?? c}
              </option>
            ))}
          </select>
        </div>
      </div>
      <p className={ix.count}>
        <span className="readout">{list.length} objets tenables ou d'évolution</span>
      </p>
      <div className={`glass hud ${ix.list}`}>
        {list.map((i) => (
          <button key={i.id} className={ix.row} onClick={() => navigate(`/index/objets/${i.id}`)}>
            <span className={ix.rowMain}>
              <span className={ix.rowName}>
                {i.n.fr} {i.n.en !== i.n.fr && <span className="en">{i.n.en}</span>}
              </span>
              <span className={`${ix.rowMeta} ${ix.clamp}`}>{i.d ?? ITEM_CATS[i.cat ?? ''] ?? ''}</span>
            </span>
          </button>
        ))}
      </div>
    </>
  )
}

export function ItemDetailPage() {
  const { id } = useParams()
  const { core } = useData()
  const navigate = useNavigate()
  const items = useDataFile<Item[]>('items.json')
  if (!core || items === null) return <BallLoader label="Chargement…" />
  const item = items?.find((x) => x.id === Number(id))
  if (!item) return <p>Objet inconnu.</p>
  // Qui l'utilise : évolutions déclenchées ou nécessitant de le tenir
  const users = Object.entries(core.evolutions)
    .filter(([, list]) => list.some((d) => d.item === item.id || d.held === item.id))
    .map(([sp]) => core.species.find((s) => s.id === Number(sp))!)
    .filter(Boolean)

  return (
    <>
      <Back />
      <div className={`glass hud ${ix.hero}`}>
        <span className="readout">{ITEM_CATS[item.cat ?? ''] ?? 'Objet'}</span>
        <h1>{item.n.fr}</h1>
        {item.n.en !== item.n.fr && <span className="en">{item.n.en}</span>}
        <p className={ix.desc}>
          {item.d ?? 'Description non disponible.'}
          {item.dLang === 'en' && <span className={ix.muted}> (en anglais)</span>}
        </p>
        <div className={ix.facts}>
          {item.hold && <span>Peut être tenu</span>}
          {item.gens?.length ? <span>Présent dans les générations {item.gens.join(', ')}</span> : <span>Générations non précisées</span>}
        </div>
      </div>
      {users.length > 0 && (
        <>
          <h2 className={styles.sectionTitle}>Sert à faire évoluer</h2>
          <div className={`glass hud ${ix.list}`}>
            {users.map((s) => (
              <button key={s.id} className={ix.row} onClick={() => navigate(`/pokemon/${s.v[0]}`)}>
                <span className={`display ${ix.thumb}`}>
                  <PokemonImage id={s.v[0]} kind="thumb" />
                </span>
                <span className={ix.rowMain}>
                  <span className={ix.rowName}>{s.n.fr}</span>
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </>
  )
}

// ================================================================ Favoris

export function FavoritesPage() {
  const { core } = useData()
  const navigate = useNavigate()
  const pokemon = useFavorites('pokemon')
  const moveIds = useFavorites('move')
  const moves = useDataFile<MoveData[]>('moves.json')
  if (!core || !pokemon || !moveIds) return <BallLoader label="Chargement…" />
  const favPokemon = [...pokemon].map((id) => core.pokemon.find((p) => p.id === id)!).filter(Boolean).sort((a, b) => a.sp - b.sp)
  const favMoves = (moves ?? []).filter((m) => moveIds.has(m.id)).sort((a, b) => a.n.fr.localeCompare(b.n.fr, 'fr'))
  return (
    <>
      <Back />
      <PageTitle code="05.6">Favoris</PageTitle>
      <h2 className={styles.sectionTitle}>Pokémon ({favPokemon.length})</h2>
      {favPokemon.length === 0 ? (
        <p className={styles.subtitle}>Touchez le cœur sur une fiche, ou faites un appui long dans la liste.</p>
      ) : (
        <div className={ix.favGrid}>
          {favPokemon.map((p) => {
            const s = core.species.find((x) => x.id === p.sp)!
            return (
              <button key={p.id} className={`glass ${ix.favCard}`} onClick={() => navigate(`/pokemon/${p.id}`)}>
                <span className={`display ${ix.favImg}`}>
                  <PokemonImage id={p.id} kind="art" />
                </span>
                <span>{p.def ? s.n.fr : (p.n?.fr ?? s.n.fr)}</span>
              </button>
            )
          })}
        </div>
      )}
      <h2 className={styles.sectionTitle}>Attaques ({favMoves.length})</h2>
      {favMoves.length === 0 ? (
        <p className={styles.subtitle}>Touchez le cœur sur la page d'une attaque.</p>
      ) : (
        <div className={`glass hud ${ix.list}`}>
          {favMoves.map((m) => (
            <button key={m.id} className={ix.row} onClick={() => navigate(`/index/attaques/${m.id}`)}>
              <span className={ix.rowMain}>
                <span className={ix.rowName}>{m.n.fr}</span>
                <span className={ix.rowMeta}>
                  Puiss. {m.p ?? '—'} · Préc. {m.a ?? '—'} · PP {m.pp ?? '—'}
                </span>
              </span>
              <TypeChip type={typeKey(m.t)} size="sm" />
            </button>
          ))}
        </div>
      )}
    </>
  )
}
