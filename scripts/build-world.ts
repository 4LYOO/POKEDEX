/**
 * « Monde » des jeux, relevé sur Poképédia (www.pokepedia.fr, CC BY-NC-SA) via son API MediaWiki :
 * - lieux de chaque jeu (catégories « Lieu de Pokémon … ») : sorties (pour la carte), objets, Pokémon sauvages et taux ;
 * - dresseurs importants (Champions d'Arène, Conseil 4 et Maîtres, rivaux) et leurs équipes par jeu.
 *
 * Instantanés versionnés dans data/world/ (copiés dans public/data/world/ par build-data).
 * Usage : node scripts/build-world.ts (après npm run data:json). Requêtes groupées par 50 pages, 1 par seconde.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import sharp from 'sharp'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { cleanWikitext, fetchPages } from './build-pokepedia.ts'

const ROOT = process.cwd()
const OUT = join(ROOT, 'data/world')
const API = 'https://www.pokepedia.fr/api.php'
const UA = 'pokedex-pwa-data-build/1.0 (instantané de données, usage personnel)'

/** Jeux (groupes de versions PokéAPI) et catégorie Poképédia de leurs lieux. */
export const GAME_CATEGORIES: [string, string][] = [
  ['red-blue', 'Lieu de Pokémon Rouge et Bleu'],
  ['yellow', 'Lieu de Pokémon Jaune'],
  ['gold-silver', 'Lieu de Pokémon Or et Argent'],
  ['crystal', 'Lieu de Pokémon Cristal'],
  ['ruby-sapphire', 'Lieu de Pokémon Rubis et Saphir'],
  ['emerald', 'Lieu de Pokémon Émeraude'],
  ['firered-leafgreen', 'Lieu de Pokémon Rouge Feu et Vert Feuille'],
  ['diamond-pearl', 'Lieu de Pokémon Diamant et Perle'],
  ['platinum', 'Lieu de Pokémon Platine'],
  ['heartgold-soulsilver', 'Lieu de Pokémon Or HeartGold et Argent SoulSilver'],
  ['black-white', 'Lieu de Pokémon Noir et Blanc'],
  ['black-2-white-2', 'Lieu de Pokémon Noir 2 et Blanc 2'],
  ['x-y', 'Lieu de Pokémon X et Y'],
  ['omega-ruby-alpha-sapphire', 'Lieu de Pokémon Rubis Oméga et Saphir Alpha'],
  ['sun-moon', 'Lieu de Pokémon Soleil et Lune'],
  ['ultra-sun-ultra-moon', 'Lieu de Pokémon Ultra-Soleil et Ultra-Lune'],
  ['lets-go-pikachu-lets-go-eevee', "Lieu de Pokémon : Let's Go, Pikachu et Let's Go, Évoli"],
  ['sword-shield', 'Lieu de Pokémon Épée et Bouclier'],
  ['brilliant-diamond-shining-pearl', 'Lieu de Pokémon Diamant Étincelant et Perle Scintillante'],
  ['legends-arceus', 'Lieu de Légendes Pokémon : Arceus'],
  ['scarlet-violet', 'Lieu de Pokémon Écarlate et Violet'],
  ['legends-za', 'Lieu de Légendes Pokémon : Z-A'],
]

const TRAINER_CATEGORIES: [string, string][] = [
  ['gym', "Champion d'Arène"],
  ['elite', 'Membre du Conseil 4'],
  ['rival', 'Rival'],
]

/** Codes de jeux de Poképédia → groupes de versions (clé normalisée : sans accents, majuscules). */
const CODE_MAP: Record<string, string[]> = {
  RB: ['red-blue'], R: ['red-blue'], B: ['red-blue'], RBJ: ['red-blue', 'yellow'], J: ['yellow'],
  OA: ['gold-silver'], O: ['gold-silver'], A: ['gold-silver'], C: ['crystal'], OAC: ['gold-silver', 'crystal'],
  RS: ['ruby-sapphire'], RU: ['ruby-sapphire'], SA: ['ruby-sapphire'], E: ['emerald'], EM: ['emerald'], RSE: ['ruby-sapphire', 'emerald'],
  RFVF: ['firered-leafgreen'], RF: ['firered-leafgreen'], VF: ['firered-leafgreen'],
  DP: ['diamond-pearl'], D: ['diamond-pearl'], P: ['diamond-pearl'], PT: ['platinum'], DPP: ['diamond-pearl', 'platinum'], DPPT: ['diamond-pearl', 'platinum'],
  HGSS: ['heartgold-soulsilver'], HG: ['heartgold-soulsilver'], SS: ['heartgold-soulsilver'],
  NB: ['black-white'], N: ['black-white'], NO: ['black-white'], BL: ['black-white'],
  N2B2: ['black-2-white-2'], NO2: ['black-2-white-2'], BL2: ['black-2-white-2'], N2: ['black-2-white-2'], B2: ['black-2-white-2'],
  XY: ['x-y'], X: ['x-y'], Y: ['x-y'], ROSA: ['omega-ruby-alpha-sapphire'], RO: ['omega-ruby-alpha-sapphire'],
  SL: ['sun-moon'], S: ['sun-moon'], L: ['sun-moon'], USUL: ['ultra-sun-ultra-moon'], US: ['ultra-sun-ultra-moon'], UL: ['ultra-sun-ultra-moon'],
  LGPE: ['lets-go-pikachu-lets-go-eevee'], LGP: ['lets-go-pikachu-lets-go-eevee'], LGE: ['lets-go-pikachu-lets-go-eevee'],
  EB: ['sword-shield'], EP: ['sword-shield'], BO: ['sword-shield'],
  DEPS: ['brilliant-diamond-shining-pearl'], DE: ['brilliant-diamond-shining-pearl'], PS: ['brilliant-diamond-shining-pearl'],
  LPA: ['legends-arceus'], EV: ['scarlet-violet'], EC: ['scarlet-violet'], VI: ['scarlet-violet'], LPZA: ['legends-za'],
}
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim()
export function gamesOf(code: string): string[] {
  const c = norm(code)
  if (CODE_MAP[c]) return CODE_MAP[c]
  // Codes combinés (« SLUSUL », « NBN2B2 ») : découpage glouton en codes connus
  const out: string[] = []
  let rest = c
  while (rest) {
    const k = Object.keys(CODE_MAP)
      .filter((x) => x.length > 1 && rest.startsWith(x))
      .sort((a, b) => b.length - a.length)[0]
    if (!k) return out.length ? [...new Set(out)] : []
    out.push(...CODE_MAP[k])
    rest = rest.slice(k.length)
  }
  return [...new Set(out)]
}

// ---------------------------------------------------------------- Analyse du wikitexte

/** Paramètres « | clé=valeur » d'un modèle (premier niveau seulement). */
export function templateParams(body: string): Record<string, string> {
  const out: Record<string, string> = {}
  let depth = 0
  let cur = ''
  const parts: string[] = []
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2)
    if (two === '{{' || two === '[[') {
      depth++
      cur += two
      i++
      continue
    }
    if (two === '}}' || two === ']]') {
      depth--
      cur += two
      i++
      continue
    }
    if (body[i] === '|' && depth === 0) {
      parts.push(cur)
      cur = ''
      continue
    }
    cur += body[i]
  }
  parts.push(cur)
  for (const p of parts) {
    const eq = p.indexOf('=')
    if (eq > 0) out[p.slice(0, eq).trim()] = p.slice(eq + 1).replace(/<!--[\s\S]*?-->/g, '').trim()
  }
  return out
}

/** Contenu d'un modèle {{Nom …}} à partir de sa position (gère l'imbrication). */
function templateAt(text: string, start: number): string {
  let depth = 0
  for (let i = start; i < text.length - 1; i++) {
    if (text.startsWith('{{', i)) {
      depth++
      i++
    } else if (text.startsWith('}}', i)) {
      depth--
      i++
      if (depth === 0) return text.slice(start + 2, i - 1)
    }
  }
  return text.slice(start + 2)
}

/** Section de niveau 2 dont le titre correspond (jusqu'à la section suivante de même niveau). */
function section(text: string, title: RegExp): string {
  const lines = text.split('\n')
  const i = lines.findIndex((l) => /^==[^=]/.test(l) && title.test(l))
  if (i < 0) return ''
  const j = lines.findIndex((l, k) => k > i && /^==[^=]/.test(l))
  return lines.slice(i + 1, j < 0 ? undefined : j).join('\n')
}

const links = (s: string) => [...s.matchAll(/\[\[([^\]|#]+)(?:[^\]]*)\]\]/g)].map((m) => m[1].trim())

export type RawItem = { name: string; games: string[]; qty: number; how: string; kind: string }
export type RawWild = { games: string[]; method: string; name: string; form: string | null; levels: string | null; rate: string | null; note: string | null }

/** Noms abrégés des anciens jeux → nom actuel. */
const ITEM_ALIASES: Record<string, string> = {
  'Morc. Étoile': "Morceau d'Étoile",
  'Pouss.Étoile': 'Poussière Étoile',
  'Écaille Cœur': 'Écaillecœur',
}

/** Objets d'une page de lieu : lignes « | {{Objet|Nom|jeu=…}} » suivies de la description. */
export function parseItems(text: string): RawItem[] {
  const sec = section(text, /Objet/)
  const lines = sec.split('\n')
  const out: RawItem[] = []
  let kind = ''
  let headingGames: string[] = []
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i]
    const h = l.match(/^=+\s*(.*?)\s*=+$/)
    if (h) {
      const jeuH = h[1].match(/\{\{jeu\|([^}|]+)/i)
      if (jeuH) headingGames = gamesOf(jeuH[1])
      else if (/génération/i.test(h[1])) headingGames = []
      kind = cleanWikitext(h[1])
      continue
    }
    const jeu = l.match(/^;\s*\{\{jeu\|([^}|]+)/i)
    if (jeu) headingGames = gamesOf(jeu[1])
    const head = l.match(/^!\s*(?:[^|]*\|)?\s*(.+)$/)
    if (head && !/^!\s*$/.test(l) && !/Obtention|Localisation/.test(l)) kind = cleanWikitext(head[1])
    const it = l.match(/^\|\s*\{\{Objet\|([^}]*)\}\}\s*(?:×\s*(\d+))?/)
    if (!it) continue
    const params = it[1].split('|')
    const name = ITEM_ALIASES[params[0].trim()] ?? params[0].trim()
    const jeuParam = params.find((p) => p.startsWith('jeu='))?.slice(4)
    // Le titre de section ({{jeu|RBJ}}) prime : le paramètre jeu= du modèle désigne surtout l'image
    const games = headingGames.length ? headingGames : jeuParam ? gamesOf(jeuParam) : []
    const next = lines[i + 1] ?? ''
    const how = next.startsWith('|') && !/^\|\s*(-|\}|\{\{Objet)/.test(next) ? cleanWikitext(next.slice(1)) : ''
    if (games.length) out.push({ name, games, qty: Number(it[2] ?? 1), how, kind })
  }
  return out
}

/** Pokémon sauvages : blocs {{#invoke:Tableau Pokémon|sauvage|jeu=…| méthode / « Nom / niveau(..) taux(..) » }}. */
/** Codes de version des tableaux de Poképédia → nom affiché (« niveau(3-5, R, 3, B) » : 3-5 dans Rouge, 3 dans Bleu). */
export const VERSION_NAMES: Record<string, string> = {
  R: 'Rouge', B: 'Bleu', J: 'Jaune', O: 'Or', A: 'Argent', C: 'Cristal', Ru: 'Rubis', Sa: 'Saphir', E: 'Émeraude',
  RF: 'Rouge Feu', VF: 'Vert Feuille', D: 'Diamant', P: 'Perle', Pt: 'Platine', HG: 'Or HeartGold', SS: 'Argent SoulSilver',
  No: 'Noir', Bl: 'Blanc', No2: 'Noir 2', Bl2: 'Blanc 2', X: 'X', Y: 'Y', RuO: 'Rubis Oméga', Ruo: 'Rubis Oméga',
  SaA: 'Saphir Alpha', Saa: 'Saphir Alpha', So: 'Soleil', Lu: 'Lune', US: 'Ultra-Soleil', UL: 'Ultra-Lune',
  LGP: 'Let’s Go Pikachu', LGE: 'Let’s Go Évoli', Ep: 'Épée', Bo: 'Bouclier', DE: 'Diamant Étincelant',
  PS: 'Perle Scintillante', Ec: 'Écarlate', Vi: 'Violet',
}
const WHEN: Record<string, string> = { journée: 'journée', jour: 'jour', matin: 'matin', nuit: 'nuit', soir: 'soir' }

/** « 3-5, R, 3, B » → [{ v: '3-5', ver: 'R' }, { v: '3', ver: 'B' }] ; « 4, 6 » → [{ v: '4, 6', ver: null }]. */
export function versionValues(args: string): { v: string; ver: string | null }[] {
  const out: { v: string; ver: string | null }[] = []
  let pending: string[] = []
  for (const tok of args.split(',').map((x) => x.trim()).filter(Boolean)) {
    if (VERSION_NAMES[tok]) {
      if (pending.length) out.push({ v: pending.join(', '), ver: tok })
      pending = []
    } else pending.push(cleanWikitext(tok))
  }
  if (pending.length) out.push({ v: pending.join(', '), ver: null })
  return out
}

const pct = (v: string) => (/^\d+(\.\d+)?$/.test(v) ? `${v} %` : v)

/** Tableaux « {{#invoke:Tableau Pokémon|sauvage|…}} » : une entrée par Pokémon, méthode et version. */
export function parseWild(text: string): RawWild[] {
  const out: RawWild[] = []
  for (const m of text.matchAll(/\{\{#invoke:Tableau Pokémon\|sauvage\|/g)) {
    const body = templateAt(text, m.index!)
    const jeu = body.match(/jeu=([^|\n]+)/)?.[1] ?? ''
    const games = gamesOf(jeu)
    if (!games.length) continue
    // Partie d'un lieu (« zone=zone 1 » : Route 1 d'Alola découpée en zones)
    const zone = cleanWikitext(body.match(/\|\s*zone=([^|\n]+)/)?.[1] ?? '')
    let method = ''
    for (const raw of body.split('\n').slice(1)) {
      const line = raw.trim()
      if (!line || line.startsWith('}}')) continue
      if (!line.includes('/')) {
        const base = cleanWikitext(line).replace(/,\s*\(/g, ' (')
        method = zone ? `${base} (${zone.replace(/^zone/i, 'Zone')})` : base
        continue
      }
      const [head, ...groups] = line.split('/').map((x) => x.trim())
      const form = head.match(/forme\(([^)]*)\)/)?.[1] ?? null
      const name = cleanWikitext(head.replace(/forme\([^)]*\)/, '').replace(/\w+\([^)]*\)/g, ''))
      if (!name) continue
      for (const group of groups) {
        const g = group.replace(/renfort\[[^\]]*\]/g, '').replace(/taux-renfort\([^)]*\)/g, '')
        const levels = [...g.matchAll(/niveau\(([^)]*)\)/g)].flatMap((x) => versionValues(x[1]))
        const rates = [...g.matchAll(/taux(?:-([a-zéèê-]+))?\(([^)]*)\)/g)]
          .filter(([, when]) => when !== 'renfort')
          .map(([, when, v]) => ({ when: when ?? '', values: versionValues(v) }))
        const cond = cleanWikitext(g.match(/précision-taux\(([^)]*)\)/)?.[1] ?? '')
        const vers = [...new Set([...levels.map((x) => x.ver), ...rates.flatMap((r) => r.values.map((x) => x.ver))].filter((x): x is string => !!x))]
        for (const ver of vers.length ? vers : [null]) {
          const lv = levels.find((x) => x.ver === ver) ?? levels.find((x) => x.ver === null)
          const parts = rates.flatMap((r) => {
            const v = r.values.find((x) => x.ver === ver) ?? r.values.find((x) => x.ver === null)
            if (!v || v.v === '-') return []
            const when = WHEN[r.when] ?? r.when.replace(/-/g, ' ')
            return [when ? `${pct(v.v)} (${when})` : pct(v.v)]
          })
          // Version où le Pokémon n'apparaît pas (aucun niveau ni taux) : pas d'entrée
          if (ver && !lv && !parts.length) continue
          const note = [ver ? VERSION_NAMES[ver] : '', cond].filter(Boolean).join(' · ') || null
          out.push({ games, method, name, form, levels: lv?.v ?? null, rate: parts.join(', ') || null, note })
        }
      }
    }
  }
  return out
}

/** Infobox du lieu : type, région, sorties. */
export function parseInfobox(text: string) {
  const m = text.match(/\{\{Infobox (Route|Ville|Lieu|Bâtiment|Grotte|Zone|Village)?/i)
  if (!m) return null
  const p = templateParams(templateAt(text, m.index!).replace(/^Infobox[^|]*/, ''))
  const exits: Record<'n' | 's' | 'e' | 'w', string[]> = { n: [], s: [], e: [], w: [] }
  for (const [k, v] of Object.entries(p)) {
    const dir = k.match(/^(?:sortie)?(nord|sud|est|ouest)$/)?.[1]
    if (!dir) continue
    const key = ({ nord: 'n', sud: 's', est: 'e', ouest: 'w' } as const)[dir as 'nord']
    exits[key].push(...links(v))
  }
  const kind = (m[1] ?? 'Lieu').toLowerCase()
  // Images de localisation citées par l'infobox (« Carte Route 201.gif », « Localisation … ROSA.gif »)
  const images = Object.entries(p)
    .filter(([k, v]) => /^localisation/i.test(k) && /\.(png|gif)$/i.test(v))
    .map(([, v]) => v.replace(/^(Fichier|File):/i, '').trim())
  return { kind, region: cleanWikitext(p['région'] ?? ''), en: cleanWikitext(p['nomen'] ?? '') || undefined, exits, inside: links(p['enclave'] ?? ''), images }
}

export type RawTeam = { games: string[]; label: string; title: string; sprite: string | null; party: { name: string; level: number | null; item: string | null; ability: string | null; moves: string[]; gender: string | null }[] }

/** Équipes d'un personnage : titres {{Jeu|…}} puis modèles {{Tableau Dresseur …}}. */
/**
 * Équipes des tableaux « Tableau Dresseur ». `pageGames` : sous-page « … /Équipes dans … » (toute la page est lue,
 * ses jeux viennent de son titre et chaque titre de section, le lieu du combat, sert de libellé).
 */
export function parseTeams(text: string, pageGames?: string[]): RawTeam[] {
  if (pageGames) return parseSubpage(text, pageGames)
  const sec = section(text, /Dans les jeux vidéo/)
  const out: RawTeam[] = []
  let games: string[] = []
  let label = ''
  let level4 = 0
  const lines = sec.split('\n')
  let offset = 0
  let lineGames: string[] = [] // « ;{{jeu|RS}} » juste avant un tableau
  for (const line of lines) {
    const h = line.match(/^(=+)\s*(.*?)\s*=+$/)
    if (h) {
      const lv = h[1].length
      const jeu = h[2].match(/\{\{jeu\|([^}|]+)/i)
      lineGames = []
      if (jeu) {
        games = gamesOf(jeu[1])
        level4 = lv
        label = ''
      } else if (lv > level4 && level4) label = cleanWikitext(h[2])
      else {
        // Titre sans jeu (« Arène de Relifac-le-Haut ») : le jeu viendra du tableau lui-même
        games = []
        level4 = 0
        label = lv >= 4 ? cleanWikitext(h[2]) : ''
      }
    }
    const lj = line.match(/^;\s*\{\{jeu\|([^}|]+)/i)
    if (lj) lineGames = gamesOf(lj[1])
    const idx = line.indexOf('{{Tableau Dresseur')
    if (idx >= 0) {
      const body = templateAt(sec, offset + idx)
      const p = templateParams(body.replace(/^Tableau Dresseur/, ''))
      // Jeux : contexte (titre ou ligne « ;{{jeu|…}} »), sauf si le paramètre jeu= du tableau en sort
      const ctx = lineGames.length ? lineGames : games
      const own = gamesOf(p['jeu'] ?? '')
      const teamGames = ctx.length ? (own.length && own.some((g) => !ctx.includes(g)) ? own : ctx) : own
      const party: RawTeam['party'] = []
      for (let k = 1; k <= 6; k++) {
        const name = p[`p${k}-nom`]
        if (!name) continue
        party.push({
          name: cleanWikitext(name),
          level: Number(p[`p${k}-niveau`]) || null,
          item: p[`p${k}-objet`] ? cleanWikitext(p[`p${k}-objet`]) : null,
          ability: p[`p${k}-talent`] ? cleanWikitext(p[`p${k}-talent`]) : null,
          moves: [1, 2, 3, 4].map((n) => p[`p${k}-capacité${n}`]).filter(Boolean).map((x) => cleanWikitext(x!)),
          gender: p[`p${k}-sexe`] ?? null,
        })
      }
      // Sprite du dresseur : « Sprite <d-sprite> <jeu>.png » (ou « VS … » tel quel), d'après le modèle de Poképédia
      const ds = p['d-sprite']?.trim()
      const sprite = ds && p['jeu'] ? `${ds.startsWith('VS') ? '' : 'Sprite '}${ds} ${p['jeu'].trim()}.${p['d-fichier']?.trim() || 'png'}` : null
      if (party.length && teamGames.length) out.push({ games: teamGames, label, title: cleanWikitext((p['d-nom'] ?? '').replace(/\[\[(?:Fichier|File):[^\]]*\]\]/gi, '').replace(/<br\s*\/?>/g, ' · ')).replace(/(\s*·\s*)+$/, ''), sprite, party })
    }
    offset += line.length + 1
  }
  return out
}

function parseSubpage(text: string, pageGames: string[]): RawTeam[] {
  if (!pageGames.length) return [] // Stadium… : hors des jeux couverts
  const out: RawTeam[] = []
  let label = ''
  for (const block of text.split(/^(?==+[^=])/m)) {
    const h = block.match(/^(=+)\s*(.*?)\s*=+\s*$/m)
    if (h && block.startsWith('=')) label = cleanWikitext(h[2])
    // Chaque tableau du bloc : même analyse que sur la page principale, jeux et libellé imposés
    for (const t of parseTeams(`== Dans les jeux vidéo ==\n${block.replace(/^=+.*=+\s*$/m, '')}`)) out.push({ ...t, games: pageGames, label })
  }
  return out
}

// ---------------------------------------------------------------- Carte schématique

/** Disposition en grille d'après les sorties nord/sud/est/ouest (parcours en largeur, cases libres les plus proches). */
export function layout(nodes: string[], oneWay: Map<string, Record<'n' | 's' | 'e' | 'w', string[]>>): Map<string, [number, number]> {
  // Liaisons réciproques : « A au nord de B » implique « B au sud de A » (souvent noté d'un seul côté)
  const OPP = { n: 's', s: 'n', e: 'w', w: 'e' } as const
  const exits = new Map<string, Record<'n' | 's' | 'e' | 'w', string[]>>()
  const get = (k: string) => exits.get(k) ?? (exits.set(k, { n: [], s: [], e: [], w: [] }), exits.get(k)!)
  for (const [a, dirs] of oneWay)
    for (const [d, list] of Object.entries(dirs) as ['n' | 's' | 'e' | 'w', string[]][])
      for (const b of list) {
        if (!get(a)[d].includes(b)) get(a)[d].push(b)
        if (!Object.values(get(b)).flat().includes(a)) get(b)[OPP[d]].push(a)
      }
  const pos = new Map<string, [number, number]>()
  const used = new Set<string>()
  const DIR = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] } as const
  const set = new Set(nodes)
  const degree = (n: string) => Object.values(exits.get(n) ?? {}).flat().filter((x) => set.has(x)).length
  const free = (x: number, y: number) => !used.has(`${x},${y}`)
  const place = (n: string, x: number, y: number) => {
    pos.set(n, [x, y])
    used.add(`${x},${y}`)
  }
  let offsetX = 0
  const pending = [...nodes].sort((a, b) => degree(b) - degree(a))
  for (const root of pending) {
    if (pos.has(root) || degree(root) === 0) continue
    place(root, offsetX, 0)
    const queue = [root]
    let maxX = offsetX
    while (queue.length) {
      const cur = queue.shift()!
      const [cx, cy] = pos.get(cur)!
      for (const [d, list] of Object.entries(exits.get(cur) ?? {}) as ['n' | 's' | 'e' | 'w', string[]][]) {
        for (const nb of list) {
          if (!set.has(nb) || pos.has(nb)) continue
          const [dx, dy] = DIR[d]
          let x = cx + dx
          let y = cy + dy
          for (let step = 0; step < 4 && !free(x, y); step++) {
            x += dx
            y += dy
          }
          if (!free(x, y)) {
            // Case libre la plus proche
            search: for (let r = 1; r < 8; r++)
              for (let ox = -r; ox <= r; ox++)
                for (let oy = -r; oy <= r; oy++)
                  if (free(cx + dx + ox, cy + dy + oy)) {
                    x = cx + dx + ox
                    y = cy + dy + oy
                    break search
                  }
          }
          place(nb, x, y)
          maxX = Math.max(maxX, x)
          queue.push(nb)
        }
      }
    }
    offsetX = maxX + 3 // composante suivante à droite
  }
  // Normalisation (coordonnées positives)
  const xs = [...pos.values()].map((p) => p[0])
  const ys = [...pos.values()].map((p) => p[1])
  const minX = Math.min(0, ...xs)
  const minY = Math.min(0, ...ys)
  for (const [k, [x, y]] of pos) pos.set(k, [x - minX, y - minY])
  return pos
}

// ---------------------------------------------------------------- Téléchargement

async function categoryMembers(category: string): Promise<string[]> {
  const out: string[] = []
  let cont: string | undefined
  do {
    const params = new URLSearchParams({ action: 'query', list: 'categorymembers', cmtitle: `Catégorie:${category}`, cmlimit: '500', cmnamespace: '0', format: 'json', formatversion: '2' })
    if (cont) params.set('cmcontinue', cont)
    const res = await fetch(`${API}?${params}`, { headers: { 'User-Agent': UA } })
    const json = (await res.json()) as { query: { categorymembers: { title: string }[] }; continue?: { cmcontinue: string } }
    out.push(...json.query.categorymembers.map((m) => m.title))
    cont = json.continue?.cmcontinue
    await new Promise((r) => setTimeout(r, 1000))
  } while (cont)
  return out
}

/** Rôle d'une équipe d'après son titre dans le jeu (« Maître », « Conseil 4 », « Championne », « Doyen »…). */
export function teamRole(title: string): 'gym' | 'elite' | 'champion' | 'rival' | undefined {
  if (/Maître|Maîtresse/i.test(title)) return 'champion'
  if (/Conseil\s*4/i.test(title)) return 'elite'
  if (/Rival/i.test(title)) return 'rival'
  if (/Champion|Doyen|Capitaine/i.test(title)) return 'gym'
  return undefined
}

/** Distance d'édition (Levenshtein), bornée aux petites chaînes. */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)])
  for (let j = 1; j <= b.length; j++) d[0][j] = j
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
  return d[a.length][b.length]
}

/**
 * Index de noms français tolérant aux variantes de Poképédia : abréviations des anciens jeux (« Pouv.Antique »),
 * œ/oe, petits mots (« Poing de Feu »), une lettre d'écart (« Lance Flamme », « Poinglace », « Chlorophyle »).
 */
export function tolerantIndex(list: { id: number; n: { fr: string } }[]) {
  const words = (s: string) =>
    s
      .replace(/œ/gi, 'oe')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w && !['de', 'd', 'du', 'la', 'le'].includes(w))
  const exact = new Map(list.map((x) => [words(x.n.fr).join(''), x.id]))
  const all = list.map((x) => ({ id: x.id, w: words(x.n.fr), k: words(x.n.fr).join('') }))
  return {
    get(raw: string): number | undefined {
      const w = words(raw)
      const k = w.join('')
      if (exact.has(k)) return exact.get(k)
      // Abréviation : chaque mot est le début du mot correspondant
      const abbr = all.filter((x) => x.w.length === w.length && x.w.every((y, i) => y.startsWith(w[i])))
      if (abbr.length === 1) return abbr[0].id
      // Une lettre d'écart (deux pour les noms longs)
      const close = all.filter((x) => Math.abs(x.k.length - k.length) <= 2 && distance(x.k, k) <= (k.length > 9 ? 2 : 1))
      return close.length === 1 ? close[0].id : undefined
    },
  }
}

// ---------------------------------------------------------------- Sprites des dresseurs

/** Télécharge les sprites cités (imageinfo par lots de 50), les convertit en WebP dans data/trainers/. */
async function attachTrainerSprites(trainers: { teams: { sprite?: string; img?: string }[] }[]) {
  const dir = join(ROOT, 'data/trainers')
  const cache = join(ROOT, '.cache/trainers')
  mkdirSync(dir, { recursive: true })
  mkdirSync(cache, { recursive: true })
  const files = [...new Set(trainers.flatMap((t) => t.teams.map((x) => x.sprite).filter((x): x is string => !!x)))]
  const urls = new Map<string, string>()
  for (let i = 0; i < files.length; i += 50) {
    const batch = files.slice(i, i + 50)
    const params = new URLSearchParams({ action: 'query', prop: 'imageinfo', iiprop: 'url', titles: batch.map((f) => `Fichier:${f}`).join('|'), format: 'json', formatversion: '2' })
    const res = await fetch(`${API}?${params}`, { headers: { 'User-Agent': UA } })
    const json = (await res.json()) as { query: { normalized?: { from: string; to: string }[]; pages: { title: string; imageinfo?: { url: string }[] }[] } }
    const back = new Map((json.query.normalized ?? []).map((n) => [n.to, n.from]))
    for (const p of json.query.pages) if (p.imageinfo?.[0]) urls.set((back.get(p.title) ?? p.title).replace(/^Fichier:/, ''), p.imageinfo[0].url)
    await new Promise((r) => setTimeout(r, 1000))
  }
  let ok = 0
  for (const f of files) {
    const url = urls.get(f)
    if (!url) continue
    const name = `${slug(f.replace(/\.(png|gif)$/i, ''))}.webp`
    const out = join(dir, name)
    if (!existsSync(out)) {
      const raw = join(cache, name)
      let buf: Buffer
      if (existsSync(raw)) buf = readFileSync(raw)
      else {
        const res = await fetch(url, { headers: { 'User-Agent': UA } })
        if (!res.ok) continue
        buf = Buffer.from(await res.arrayBuffer())
        writeFileSync(raw, buf)
        await new Promise((r) => setTimeout(r, 300))
      }
      try {
        await sharp(buf, { page: 0 }).resize({ height: 160, withoutEnlargement: true, kernel: 'nearest' }).webp({ quality: 90, alphaQuality: 100 }).toFile(out)
      } catch {
        continue
      }
    }
    ok++
    for (const t of trainers) for (const team of t.teams) if (team.sprite === f) team.img = name
  }
  for (const t of trainers) for (const team of t.teams) delete team.sprite
  console.log(`Sprites de dresseurs : ${ok}/${files.length}`)
}

// ---------------------------------------------------------------- Assemblage

type Core = {
  species: { id: number; n: { fr: string } }[]
  pokemon: { id: number; sp: number; def?: boolean; n?: { fr: string }; fn?: { fr: string } }[]
}

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

type RosterEntry = { page: string; note?: string; name?: string }
/** Liste de référence des dresseurs importants par jeu (data/trainers-roster.json, relevée à la main). */
export function readRoster(): Record<string, Record<string, RosterEntry[]>> {
  const raw = JSON.parse(readFileSync(join(ROOT, 'data/trainers-roster.json'), 'utf8')) as { games: Record<string, Record<string, (string | [string, string] | RosterEntry)[]>> }
  const norm = (e: string | [string, string] | RosterEntry): RosterEntry => (typeof e === 'string' ? { page: e } : Array.isArray(e) ? { page: e[0], note: e[1] } : e)
  return Object.fromEntries(Object.entries(raw.games).map(([g, byRole]) => [g, Object.fromEntries(Object.entries(byRole).map(([r, l]) => [r, l.map(norm)]))]))
}

/** Jeux d'une sous-page « … /Équipes dans Pokémon Or, Argent et Cristal » (le tableau n'indique souvent que « O »). */
const SUBPAGE_GAMES: [RegExp, string[]][] = [
  [/Rouge Feu et Vert Feuille/, ['firered-leafgreen']],
  [/Rouge et Bleu/, ['red-blue']],
  [/Jaune/, ['yellow']],
  [/HeartGold/, ['heartgold-soulsilver']],
  [/Or, Argent et Cristal/, ['gold-silver', 'crystal']],
  [/Diamant Étincelant/, ['brilliant-diamond-shining-pearl']],
  [/Diamant et Perle/, ['diamond-pearl']],
  [/Platine/, ['platinum']],
  [/Noir 2 et Blanc 2/, ['black-2-white-2']],
  [/Noir et Blanc/, ['black-white']],
  [/Épée et Bouclier/, ['sword-shield']],
]
export const subpageGames = (title: string) => SUBPAGE_GAMES.find(([re]) => re.test(title))?.[1] ?? []

async function main() {
  const read = (f: string) => JSON.parse(readFileSync(join(ROOT, 'public/data', f), 'utf8'))
  const core = read('core.json') as Core
  const items = read('items.json') as { id: number; n: { fr: string } }[]
  const moves = read('moves.json') as { id: number; n: { fr: string } }[]
  const abilities = read('abilities.json') as { id: number; n: { fr: string } }[]
  const key = (s: string) => slug(s).replace(/-/g, '')
  const itemId = tolerantIndex(items)
  const moveId = tolerantIndex(moves)
  const abilityId = tolerantIndex(abilities)
  const speciesId = new Map(core.species.map((s) => [key(s.n.fr), s.id]))
  const pokemonId = (name: string, form: string | null): number | null => {
    const sp = speciesId.get(key(name))
    if (!sp) return null
    const varieties = core.pokemon.filter((p) => p.sp === sp)
    if (form) {
      const f = key(form)
      const v = varieties.find((p) => key(p.fn?.fr ?? p.n?.fr ?? '').includes(f))
      if (v) return v.id
    }
    return varieties.find((p) => p.def)?.id ?? varieties[0]?.id ?? null
  }
  const unknown = new Map<string, number>()
  const miss = (k: string) => unknown.set(k, (unknown.get(k) ?? 0) + 1)

  // --- Lieux par jeu (sautés avec --dresseurs : seulement les dresseurs)
  if (!process.argv.includes('--dresseurs')) {
  const perGame = new Map<string, string[]>()
  for (const [game, cat] of GAME_CATEGORIES) perGame.set(game, await categoryMembers(cat))
  // Versions sœurs : mêmes lieux (Cristal ↔ Or/Argent, Platine ↔ Diamant/Perle…)
  const SIBLINGS: [string, string][] = [
    ['crystal', 'gold-silver'],
    ['yellow', 'red-blue'],
    ['emerald', 'ruby-sapphire'],
    ['platinum', 'diamond-pearl'],
    ['ultra-sun-ultra-moon', 'sun-moon'],
    ['black-2-white-2', 'black-white'],
  ]
  for (const [a, b] of SIBLINGS) {
    const union = [...new Set([...perGame.get(a)!, ...perGame.get(b)!])]
    perGame.set(a, union)
    perGame.set(b, union)
  }
  // Pages rangées seulement dans la catégorie de la région (« Lieu d'Unys » : Château Enfoui, Tour des Cieux…) ou
  // sans la catégorie d'un des jeux (Route 23 et Plateau Indigo dans HGSS) : ajoutées au jeu si elles y ont des
  // Pokémon sauvages ou des objets
  const REGION_GAMES: [string, string[]][] = [
    ['Lieu de Kanto', ['red-blue', 'yellow', 'gold-silver', 'crystal', 'firered-leafgreen', 'heartgold-soulsilver', 'lets-go-pikachu-lets-go-eevee']],
    ['Lieu de Johto', ['gold-silver', 'crystal', 'heartgold-soulsilver']],
    ['Lieu des Îles Sevii', ['firered-leafgreen']],
    ['Lieu de Hoenn', ['ruby-sapphire', 'emerald', 'omega-ruby-alpha-sapphire']],
    ['Lieu de Sinnoh', ['diamond-pearl', 'platinum', 'brilliant-diamond-shining-pearl']],
    ["Lieu d'Unys", ['black-white', 'black-2-white-2']],
    ['Lieu de Kalos', ['x-y', 'legends-za']],
    ["Lieu d'Alola", ['sun-moon', 'ultra-sun-ultra-moon']],
    ['Lieu de Galar', ['sword-shield']],
    ['Lieu de Paldea', ['scarlet-violet']],
  ]
  const regionPages = new Map<string, string[]>()
  for (const [cat] of REGION_GAMES) regionPages.set(cat, await categoryMembers(cat))
  const allPlaces = [...new Set([...perGame.values(), ...regionPages.values()].flat())]
  console.log(`Lieux : ${allPlaces.length} pages`)
  const content = await fetchPages(allPlaces)
  for (const [cat, games] of REGION_GAMES)
    for (const title of regionPages.get(cat)!) {
      const text = content.get(title)
      if (!text) continue
      const wild = parseWild(text)
      const its = parseItems(text)
      for (const game of games) {
        const list = perGame.get(game)!
        if (!list.includes(title) && (wild.some((x) => x.games.includes(game)) || its.some((x) => x.games.includes(game)))) list.push(title)
      }
    }

  mkdirSync(OUT, { recursive: true })
  for (const [game, titles] of perGame) {
    const places = titles
      .map((title) => {
        const text = content.get(title)
        if (!text) return null
        const info = parseInfobox(text)
        const itemsHere = parseItems(text)
          .filter((x) => x.games.includes(game))
          .map((x) => {
            const id = itemId.get(x.name) ?? null
            if (id === null) miss(`objet:${x.name}`)
            return { n: x.name, id, q: x.qty > 1 ? x.qty : undefined, how: x.how || undefined, k: x.kind || undefined }
          })
        const wildHere = parseWild(text).filter((x) => x.games.includes(game))
        const byMethod = new Map<string, { p: number | null; n: string; lv?: string; r?: string; v?: string }[]>()
        for (const w of wildHere) {
          const p = pokemonId(w.name, w.form)
          if (p === null) miss(`pokémon:${w.name}`)
          const list = byMethod.get(w.method) ?? []
          list.push({ p, n: w.name + (w.form ? ` (${w.form})` : ''), lv: w.levels ?? undefined, r: w.rate ?? undefined, v: w.note ?? undefined })
          byMethod.set(w.method, list)
        }
        return {
          id: slug(title),
          name: title.replace(/\s*\([^)]*\)$/, ''),
          en: info?.en,
          page: title,
          kind: info?.kind ?? 'lieu',
          region: info?.region || undefined,
          exits: info?.exits,
          inside: info?.inside,
          img: info?.images.length ? info.images : undefined,
          items: itemsHere,
          wild: [...byMethod].map(([method, list]) => ({ m: method, list })),
        }
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
    // Carte schématique : sorties vers des lieux du même jeu
    const titleSet = new Set(places.map((p) => p.page))
    const exits = new Map(places.map((p) => [p.page, p.exits ?? { n: [], s: [], e: [], w: [] }]))
    const pos = layout([...titleSet], exits)
    const idOf = new Map(places.map((p) => [p.page, p.id]))
    const out = places.map((p) => ({
      ...p,
      exits: p.exits ? Object.fromEntries(Object.entries(p.exits).map(([d, l]) => [d, l.filter((t) => titleSet.has(t)).map((t) => idOf.get(t))]).filter(([, l]) => (l as string[]).length)) : undefined,
      inside: p.inside?.filter((t) => titleSet.has(t)).map((t) => idOf.get(t)),
      xy: pos.get(p.page),
      page: undefined,
    }))
    writeFileSync(join(OUT, `${game}.json`), JSON.stringify({ game, places: out }))
    console.log(`  ${game} : ${out.length} lieux, ${out.filter((p) => p.xy).length} sur la carte, ${out.reduce((a, p) => a + p.items.length, 0)} objets`)
  }

  }

  // --- Dresseurs importants
  const trainers: { id: string; name: string; role: string; teams: unknown[] }[] = []
  const rolePages = new Map<string, string>()
  for (const [role, cat] of TRAINER_CATEGORIES) for (const t of await categoryMembers(cat)) if (!rolePages.has(t)) rolePages.set(t, role)
  // Liste de référence (data/trainers-roster.json) : dresseurs hors catégories (Red, Trace, Menzi…) ajoutés
  const roster = readRoster()
  for (const byRole of Object.values(roster)) for (const [role, list] of Object.entries(byRole)) for (const e of list) if (!rolePages.has(e.page)) rolePages.set(e.page, role)
  const tContent = await fetchPages([...rolePages.keys()])
  // Sous-pages « <Dresseur>/Équipes dans Pokémon … » (équipes des rivaux au fil du jeu)
  const subOf = new Map([...tContent].map(([title, text]) => [title, [...new Set([...text.matchAll(/\[\[([^\]|]+\/Équipes dans [^\]|]+)/g)].map((m) => m[1].trim()))]]))
  const subContent = await fetchPages([...subOf.values()].flat())
  for (const [title, role] of rolePages) {
    const text = tContent.get(title)
    if (!text) continue
    const profession = cleanWikitext(text.match(/\|\s*profession\s*=([^\n]*)/)?.[1] ?? '')
    const raw = [...parseTeams(text), ...(subOf.get(title) ?? []).flatMap((sub) => parseTeams(subContent.get(sub) ?? '', subpageGames(sub)))]
    // Même combat présent sur la page et sur une sous-page : une seule fois
    const seen = new Set<string>()
    const unique = raw.filter((t) => {
      const k = `${t.games.join(',')}|${t.party.map((m) => `${m.name}${m.level}`).join(',')}`
      return !seen.has(k) && seen.add(k)
    })
    const teams = unique.map((t) => ({
      role: teamRole(t.title),
      g: t.games,
      label: t.label || undefined,
      title: t.title || undefined,
      sprite: t.sprite ?? undefined,
      party: t.party.map((m) => {
        // Formes régionales : « Raichu d'Alola », « Galopa de Galar »
        const regional = m.name.match(/^(.*?)\s+(?:d'|d’|de\s+)(Alola|Galar|Hisui|Paldea)$/)
        const p = regional ? pokemonId(regional[1], regional[2]) : pokemonId(m.name, null)
        if (p === null) miss(`pokémon:${m.name}`)
        return {
          p,
          n: m.name,
          lv: m.level ?? undefined,
          item: m.item ? (itemId.get(m.item) ?? m.item) : undefined,
          ab: m.ability ? (abilityId.get(m.ability) ?? m.ability) : undefined,
          mv: m.moves.map((x) => moveId.get(x) ?? x),
        }
      }),
    }))
    if (!teams.length) continue
    const finalRole = role === 'elite' && /Maître/.test(profession) ? 'champion' : role
    trainers.push({ id: slug(title), name: title.replace(/\s*\([^)]*\)$/, ''), role: finalRole, teams })
  }
  await attachTrainerSprites(trainers as unknown as { teams: { sprite?: string; img?: string }[] }[])
  // Liste de référence par jeu : identifiants des dresseurs, dans l'ordre du jeu
  const ids = new Set(trainers.map((t) => t.id))
  const rosterOut: Record<string, Record<string, { id: string; note?: string; name?: string }[]>> = {}
  for (const [game, byRole] of Object.entries(roster))
    rosterOut[game] = Object.fromEntries(
      Object.entries(byRole).map(([role, list]) => [
        role,
        list.flatMap((e) => {
          if (!ids.has(slug(e.page))) {
            miss(`dresseur sans équipe:${e.page}`)
            return []
          }
          return [{ id: slug(e.page), ...(e.note ? { note: e.note } : {}), ...(e.name ? { name: e.name } : {}) }]
        }),
      ]),
    )
  writeFileSync(join(OUT, 'trainers.json'), JSON.stringify({ source: 'Poképédia (www.pokepedia.fr), CC BY-NC-SA', fetchedAt: new Date().toISOString().slice(0, 10), roster: rosterOut, trainers }))
  console.log(`Dresseurs : ${trainers.length}, ${trainers.reduce((a, t) => a + t.teams.length, 0)} équipes`)
  const noTeam = [...unknown.keys()].filter((k) => k.startsWith('dresseur sans équipe:'))
  if (noTeam.length) console.log('Liste de référence, dresseurs sans équipe :', noTeam.map((k) => k.split(':')[1]).join(', '))
  const top = [...unknown].sort((a, b) => b[1] - a[1]).slice(0, 25)
  if (top.length) console.log('Non reconnus (extrait) :', top.map(([k, n]) => `${k}×${n}`).join(' · '))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
