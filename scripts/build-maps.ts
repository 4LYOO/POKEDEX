/**
 * Cartes des jeux et zones cliquables, découpées comme dans les jeux : une carte par région ou par DLC (Johto puis
 * Kanto, Kanto puis îles Sevii, Galar puis Isolarmure et Couronneige…), vue d'ensemble d'Alola puis une carte par île.
 *
 * - Kanto → Kalos : cartes de Pokéarth (Serebii) et leurs zones dessinées à la main (rectangles, polygones, cercles),
 *   instantanées dans data/maps/pokearth/.
 * - Alola et Hisui : contours exacts tirés des captures « Localisation … » de Poképédia (lieu surligné), extraits par
 *   scripts/alola_map.py et scripts/hisui_map.py dans data/maps/registered/ (même format que Pokéarth).
 * - Galar et Paldea : cartes complètes de Pokéarth, lieux repérés par un point (captures de Poképédia recalées par
 *   scripts/register_maps.py) ; une carte par DLC (Isolarmure, Couronneige ; Kitakami, Terarium).
 *
 * Sorties : data/maps/<jeu>.json (zones en fractions) et les images de carte, copiées par build-data.
 * Usage : node scripts/build-maps.ts (après npm run world) ; avec --captures, télécharge aussi dans .cache/maps les
 * captures de Poképédia utilisées par les outils Python.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { GAME_CATEGORIES } from './build-world.ts'

const ROOT = process.cwd()
const CACHE = join(ROOT, '.cache/maps')
const OUT = join(ROOT, 'data/maps')
const API = 'https://www.pokepedia.fr/api.php'
const UA = 'pokedex-pwa-data-build/1.0 (instantané de données, usage personnel)'

type Img = { name: string; url: string; width: number; height: number }

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
const loose = (s: string) => slug(s).replace(/-/g, '')

async function inventory(): Promise<Img[]> {
  const file = join(CACHE, 'inventory.json')
  if (existsSync(file)) return JSON.parse(readFileSync(file, 'utf8'))
  const out: Img[] = []
  let cont: string | undefined
  do {
    const params = new URLSearchParams({ action: 'query', list: 'allimages', aiprefix: 'Localisation', ailimit: '500', aiprop: 'size|url', format: 'json', formatversion: '2' })
    if (cont) params.set('aicontinue', cont)
    const res = await fetch(`${API}?${params}`, { headers: { 'User-Agent': UA } })
    const json = (await res.json()) as { query: { allimages: Img[] }; continue?: { aicontinue: string } }
    out.push(...json.query.allimages)
    cont = json.continue?.aicontinue
    await new Promise((r) => setTimeout(r, 1000))
  } while (cont)
  mkdirSync(CACHE, { recursive: true })
  writeFileSync(file, JSON.stringify(out))
  return out
}

async function download(img: Img): Promise<Buffer> {
  const file = join(CACHE, createHash('sha1').update(img.name).digest('hex'))
  if (existsSync(file)) return readFileSync(file)
  const res = await fetch(img.url, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`${img.name} : HTTP ${res.status}`)
  const buf = Buffer.from(await res.arrayBuffer())
  writeFileSync(file, buf)
  await new Promise((r) => setTimeout(r, 400))
  return buf
}

async function main() {
  mkdirSync(OUT, { recursive: true })
  if (process.argv.includes('--captures')) {
    // Captures d'Ultra-Soleil/Ultra-Lune, Légendes Arceus, Épée/Bouclier et Écarlate/Violet (outils Python)
    const list = (await inventory()).filter((i) => /_(USUL|LPA|EB|EV)\.(png|jpg)$/.test(i.name))
    for (const img of list) await download(img)
    console.log(`Captures : ${list.length}`)
  }
  for (const [game] of GAME_CATEGORIES) {
    const worldFile = join(ROOT, 'data/world', `${game}.json`)
    if (!existsSync(worldFile)) continue
    const places = (JSON.parse(readFileSync(worldFile, 'utf8')) as { places: { id: string; name: string; en?: string; kind?: string }[] }).places
    finish(game, (await pokearthMap(game, places)) ?? (await registeredMaps(game, places)) ?? [])
  }
  // Images de région qui ne servent plus
  const used = new Set(readdirSync(OUT).filter((f) => f.endsWith('.json')).flatMap((f) => (JSON.parse(readFileSync(join(OUT, f), 'utf8')) as { maps: { file: string }[] }).maps.map((m) => m.file)))
  for (const f of readdirSync(OUT)) if (f.endsWith('.webp') && !used.has(f)) rmSync(join(OUT, f))
}

/** Écrit les cartes retenues d'un jeu et supprime les images des cartes écartées. */
function finish(game: string, maps: { file: string; w: number; h: number; region: string; source?: string; zones: { id: string }[] }[]) {
  for (const f of readdirSync(OUT)) if (f.startsWith(`${game}-`) && f.endsWith('.webp') && !maps.some((m) => m.file === f)) rmSync(join(OUT, f))
  if (maps.length) writeFileSync(join(OUT, `${game}.json`), JSON.stringify({ game, source: maps[0].source ?? 'Poképédia (www.pokepedia.fr)', maps }))
  else rmSync(join(OUT, `${game}.json`), { force: true })
  const line = `${game} : ${maps.map((m) => `${m.region || '?'} ${m.w}×${m.h} (${m.zones.length} zones)`).join(', ') || 'aucune carte'}`
  console.log(line)
  return line
}

// ---------------------------------------------------------------- Cartes complètes recalées (Galar, Paldea, Unys 2)

/**
 * Cartes complètes du jeu (Pokéarth de Serebii) sur lesquelles les captures de Poképédia ont été recalées par
 * scripts/register_maps.py (OpenCV) : data/maps/registered/<code>.json donne, pour chaque capture, la carte et le point
 * du lieu (centre de la capture, ou pointe du curseur dans Épée/Bouclier). Unys (Noir 2/Blanc 2) : zones de la carte
 * cliquable de Pokéarth (titres anglais, rattachés aux lieux par les noms de PokéAPI).
 */
/** `base` : image source (index des cartes du recalage) ; `crop` : découpe [x0, y0, x1, y1] en fractions, pour
 * séparer des régions dessinées sur une même image sans répétition (Galar, Couronneige ; Isolarmure sans la côte de Galar). */
const REGISTERED: Record<string, { code: string; bases: string[]; maps: { base: number; region: string; crop?: number[]; keep?: (p: { name: string; kind?: string }) => boolean }[] }> = {
  'scarlet-violet': {
    code: 'EV',
    bases: ['paldea.webp', 'kitakami.webp', 'terarium.webp'],
    maps: [
      // Paldea : villes, zones et lieux de la carte (déserts, lacs, montagnes, mers, grottes) ; boutiques écartées
      { base: 0, region: 'Paldea' },
      { base: 1, region: 'Septentria' },
      { base: 2, region: 'Terra-Dôme' },
    ],
  },
  'sword-shield': {
    code: 'EB',
    bases: ['galar.webp', 'isleofarmor.webp'],
    // Comme dans le jeu : Galar, puis les deux DLC (Isolarmure, Couronneige) chacun sur sa carte
    maps: [
      { base: 0, region: 'Galar', crop: [0, 0, 0.56, 0.72] },
      { base: 1, region: 'Isolarmure', crop: [0.2, 0, 0.82, 1] },
      { base: 0, region: 'Couronneige', crop: [0, 0.72, 0.56, 1] },
    ],
  },

}
const REG = join(ROOT, 'data/maps/registered')
/** Lieu situé dans un autre : repère du lieu hôte, décalé (fractions) pour rester touchable séparément. */
const SAME_SPOT: Record<string, { host: string; dx: number; dy: number }> = { 'zone-zero': { host: 'cratere-de-paldea', dx: 0, dy: 0.05 } }
const PIN = 0.022 // côté de la zone tactile autour d'un point (fraction de la largeur)

async function registeredMaps(game: string, places: { id: string; name: string; kind?: string }[]) {
  const ids = new Set(places.map((p) => p.id))
  const conf = REGISTERED[game]
  if (conf) {
    const data = JSON.parse(readFileSync(join(REG, `${conf.code}.json`), 'utf8')) as { zones: { slug: string; base: number; x: number; y: number; inliers: number }[] }
    const out = []
    for (const m of conf.maps) {
      const bi = m.base
      const src = join(REG, conf.bases[bi])
      const full = await sharp(src).metadata()
      const [cx0, cy0, cx1, cy1] = m.crop ?? [0, 0, 1, 1]
      const area = { left: Math.round(cx0 * full.width!), top: Math.round(cy0 * full.height!), width: Math.round((cx1 - cx0) * full.width!), height: Math.round((cy1 - cy0) * full.height!) }
      const file = `${game}-${slug(m.region)}.webp`
      await sharp(src).extract(area).webp({ quality: 88 }).toFile(join(OUT, file))
      const meta = { width: area.width, height: area.height }
      const inCrop = (z: { x: number; y: number }) => z.x >= cx0 && z.x <= cx1 && z.y >= cy0 && z.y <= cy1
      // Lieu de la capture : page du lieu, sinon page dont le nom commence la capture (chaînes de boutiques :
      // « Café des Flots Centre 1 Mesaledo » → Café des Flots, un repère par magasin) ou l'inverse (« Lac Cristallin »)
      const sorted = [...ids].sort((a, b) => b.length - a.length)
      const resolveSlug = (slugName: string) =>
        ids.has(slugName) ? { id: slugName, chain: false } : (() => {
          const prefix = sorted.find((id) => slugName.startsWith(`${id}-`))
          // « Winscor Nord » : partie d'une ville (pas une boutique en chaîne)
          if (prefix) return { id: prefix, chain: places.find((p) => p.id === prefix)?.kind !== 'ville' }
          const longer = sorted.filter((id) => id.startsWith(`${slugName}-`))
          return longer.length === 1 ? { id: longer[0], chain: false } : null
        })()
      const byId = new Map(places.map((p) => [p.id, p]))
      const best = new Map<string, { x: number; y: number; inliers: number; id: string }>()
      for (const z of data.zones) {
        if (z.base !== bi || !inCrop(z)) continue
        const r = resolveSlug(z.slug)
        // Boutiques en chaîne (repères dans les villes) : écartées
        if (!r || r.chain) continue
        if (m.keep && !m.keep(byId.get(r.id)!)) continue
        const local = { x: (z.x - cx0) / (cx1 - cx0), y: (z.y - cy0) / (cy1 - cy0) }
        if ((best.get(r.id)?.inliers ?? 0) < z.inliers) best.set(r.id, { ...z, ...local, id: r.id })
      }
      // Ville sans capture recalée : position moyenne de ses boutiques (« Club Sandwich Frigao »…)
      for (const p of places) {
        if (p.kind !== 'ville' || best.has(p.id) || (m.keep && !m.keep(p))) continue
        const shops = data.zones.filter((z) => z.base === bi && z.slug.endsWith(`-${p.id}`) && inCrop(z))
        if (!shops.length) continue
        const x = shops.reduce((a, z) => a + z.x, 0) / shops.length
        const y = shops.reduce((a, z) => a + z.y, 0) / shops.length
        best.set(p.id, { x: (x - cx0) / (cx1 - cx0), y: (y - cy0) / (cy1 - cy0), inliers: 0, id: p.id })
      }
      // Lieu situé dans un autre (Zone Zéro, au fond du Cratère de Paldea) : même repère
      for (const [id, { host, dx, dy }] of Object.entries(SAME_SPOT)) {
        const h = best.get(host) ?? data.zones.find((z) => z.base === bi && z.slug === host)
        if (ids.has(id) && !best.has(id) && h) best.set(id, { x: h.x + dx, y: h.y + dy, inliers: 0, id })
      }
      const ratio = meta.width! / meta.height!
      const zones = [...best.values()].map((z) => ({
        id: z.id,
        box: [z.x - PIN / 2, z.y - (PIN * ratio) / 2, PIN, PIN * ratio].map((v) => Math.round(v * 10000) / 10000),
      }))
      if (zones.length) out.push({ file, w: meta.width, h: meta.height, region: m.region, key: slug(m.region), source: 'Pokéarth (Serebii), captures de Poképédia', pins: true, zones })
    }
    return out
  }
  return null
}
// ---------------------------------------------------------------- Cartes cliquables de Pokéarth (Kanto → Kalos)

/**
 * Cartes de Pokéarth (Serebii) avec leurs zones dessinées à la main (balises <area> : rectangles, polygones, cercles),
 * instantanées dans data/maps/pokearth/<région>.{webp,json}. Une seule carte par jeu : morceaux découpés (`crop`, en
 * pixels) et placés côte à côte (`at`) quand le jeu couvre deux régions (Johto à l'ouest de Kanto).
 */
type PeArea = { title: string; shape: 'rect' | 'poly' | 'circle'; coords: number[]; link?: string }
/** Une carte : image source (data/maps/<src>.{webp,json}), découpe éventuelle [x0, y0, x1, y1] en pixels. */
type Drawn = { region: string; src: string; crop?: [number, number, number, number] }
const PE = join(ROOT, 'data/maps')
// Comme dans les jeux : une carte par région ou par DLC, dans l'ordre du jeu
const KANTO: Drawn = { region: 'Kanto', src: 'pokearth/kanto', crop: [0, 0, 200, 150] }
const SEVII: Drawn = { region: 'Îles Sevii', src: 'pokearth/kanto', crop: [0, 150, 200, 618] }
const JOHTO: Drawn = { region: 'Johto', src: 'pokearth/johto' }
const HOENN: Drawn = { region: 'Hoenn', src: 'pokearth/hoenn' }
const SINNOH: Drawn = { region: 'Sinnoh', src: 'pokearth/sinnoh' }
const UNOVA: Drawn = { region: 'Unys', src: 'pokearth/unova' }
// Alola : vue d'ensemble (îles cliquables) puis une carte par île (scripts/alola_map.py)
const ALOLA: Drawn[] = [
  { region: 'Alola', src: 'registered/alola' },
  ...['Mele-Mele', 'Akala', 'Ula-Ula', 'Poni'].map((r) => ({ region: r, src: `registered/alola-${slug(r)}` })),
]
const POKEPEDIA = 'Poképédia (www.pokepedia.fr)'
const POKEARTH: Record<string, { maps: Drawn[]; source?: string }> = {
  'red-blue': { maps: [KANTO] },
  yellow: { maps: [KANTO] },
  'lets-go-pikachu-lets-go-eevee': { maps: [KANTO] },
  'firered-leafgreen': { maps: [KANTO, SEVII] },
  'gold-silver': { maps: [JOHTO, KANTO] },
  crystal: { maps: [JOHTO, KANTO] },
  'heartgold-soulsilver': { maps: [JOHTO, KANTO] },
  'ruby-sapphire': { maps: [HOENN] },
  emerald: { maps: [HOENN] },
  // Omega Rubis / Alpha Saphir : carte du jeu reconstituée depuis ses captures, grottes et monts compris (scripts/oras_map.py)
  'omega-ruby-alpha-sapphire': { maps: [{ region: 'Hoenn', src: 'registered/hoenn-rosa' }], source: POKEPEDIA },
  'diamond-pearl': { maps: [SINNOH] },
  platinum: { maps: [SINNOH] },
  'brilliant-diamond-shining-pearl': { maps: [SINNOH] },
  'black-white': { maps: [UNOVA] },
  'black-2-white-2': { maps: [UNOVA] },
  'x-y': { maps: [{ region: 'Kalos', src: 'pokearth/kalos' }] },
  'sun-moon': { maps: ALOLA, source: POKEPEDIA },
  'ultra-sun-ultra-moon': { maps: ALOLA, source: POKEPEDIA },
  // Hisui : contours des zones tirés des captures de Poképédia (scripts/hisui_map.py)
  'legends-arceus': { maps: [{ region: 'Hisui', src: 'registered/hisui' }], source: POKEPEDIA },
}
/** Titres de Pokéarth (anglais, parfois mal orthographiés) → nom de lieu de Poképédia ou de PokéAPI. */
const PE_ALIAS: Record<string, string> = {
  'Floccesy Town': 'Pavonnay',
  PWT: 'Pokémon World Tournament',
  'Liberty Island': 'Île Liberté',
  'Valley Windwords': 'Valley Windworks',
  'Chamber of Empitness': 'Chambre Néant',
  'Lost Hotel': 'Hôtel Désolation',
  'Five Isle Meadow': 'Pré de l’Île 5',
  'Seavault Canyon': 'Sevault Canyon',
}
/** Zones erronées de Pokéarth : l'Aire de Détente y reprend les coordonnées de Bonaugure ; c'est le repère bleu
 * resté sans zone au sud-est de la Zone de Combat. */
const PE_FIX: Record<string, Record<string, number[]>> = { 'pokearth/sinnoh': { 'Resort Area': [177, 60, 183, 66] } }
/** Lieux dessinés sur la carte de Pokéarth mais sans zone : Verchamps (carré de la ville au sud de Sinnoh). */
const PE_ADD: Record<string, PeArea[]> = { 'pokearth/sinnoh': [{ title: 'Verchamps', shape: 'rect', coords: [129, 138, 140, 149] }] }
/** Second essai quand le lieu a changé de nom (Tour Pokémon devenue Tour Radio de Kanto dans HGSS). */
const PE_FALLBACK: Record<string, string> = {
  'Pokémon Tower': 'Lavender Radio Tower',
  // Alola : même lieu sous deux noms selon la version (Soleil/Lune) ; le premier présent dans le jeu
  'Lac du Halo': 'Lac du Halo Solaire',
  Autel: 'Autel du Soleil et de la Lune',
}
export type Zone = { id: string; box: number[]; poly?: number[]; round?: true; link?: string }
const r4 = (v: number) => Math.round(v * 10000) / 10000

/** Rattache un titre de Pokéarth à un lieu du jeu : nom anglais (infobox), nom français, « Route N » → « Chenal N ». */
export function peResolver(places: { id: string; name: string; en?: string }[]) {
  const byEn = new Map<string, string>()
  const byName = new Map<string, string>()
  for (const p of places) {
    if (p.en) byEn.set(loose(p.en.replace(/\s*\([^)]*\)$/, '')), p.id)
    byName.set(loose(p.name), p.id)
  }
  // « Route 4 (Alola) » : aussi sans la précision entre parenthèses
  for (const p of places) {
    const short = loose(p.name.replace(/\s*\([^)]*\)$/, ''))
    if (!byName.has(short)) byName.set(short, p.id)
  }
  const find = (title: string) => {
    const t = (PE_ALIAS[title] ?? title).replace(/\s*\([^)]*\)$/, '')
    const sea = /^Route \d+$/.test(t) ? `Chenal ${t.slice(6)}` : null
    return byEn.get(loose(t)) ?? byName.get(loose(t)) ?? (sea ? byName.get(loose(sea)) : undefined) ?? null
  }
  return (title: string) => find(title) ?? (PE_FALLBACK[title] ? find(PE_FALLBACK[title]) : null)
}

async function pokearthMap(game: string, places: { id: string; name: string; en?: string }[]) {
  const conf = POKEARTH[game]
  if (!conf) return null
  const resolve = peResolver(places)
  const out = []
  const unknown: string[] = []
  for (const m of conf.maps) {
    const data = JSON.parse(readFileSync(join(PE, `${m.src}.json`), 'utf8')) as { width: number; height: number; areas: PeArea[] }
    const [x0, y0, x1, y1] = m.crop ?? [0, 0, data.width, data.height]
    const W = x1 - x0
    const H = y1 - y0
    const tx = (x: number) => (Math.min(Math.max(x, x0), x1) - x0) / W
    const ty = (y: number) => (Math.min(Math.max(y, y0), y1) - y0) / H
    const zones: Zone[] = []
    // Zones ajoutées : relevées à la main (PE_ADD) ou reportées depuis les captures (<région>-extra.json, scripts/extra_zones.py)
    const extraFile = join(PE, `${m.src}-extra.json`)
    const extra = existsSync(extraFile) ? (JSON.parse(readFileSync(extraFile, 'utf8')) as { areas: PeArea[] }).areas : []
    for (const a of [...data.areas, ...(PE_ADD[m.src] ?? []), ...extra]) {
      const c = PE_FIX[m.src]?.[a.title] ?? a.coords
      const pts: [number, number][] =
        a.shape === 'rect'
          ? [
              [c[0], c[1]],
              [c[2] + 1, c[3] + 1],
            ]
          : a.shape === 'circle'
            ? [
                [c[0] - c[2], c[1] - c[2]],
                [c[0] + c[2], c[1] + c[2]],
              ]
            : c.flatMap((v, i) => (i % 2 ? [] : [[v, c[i + 1]] as [number, number]]))
      const xs = pts.map(([x]) => x)
      const ys = pts.map(([, y]) => y)
      const cx = (Math.min(...xs) + Math.max(...xs)) / 2
      const cy = (Math.min(...ys) + Math.max(...ys)) / 2
      if (cx < x0 || cx >= x1 || cy < y0 || cy >= y1) continue // hors de la découpe
      // Lien vers une autre carte (île de la vue d'ensemble d'Alola) ou lieu du jeu
      const id = a.link ? `carte:${a.link}` : resolve(a.title)
      if (!id) {
        unknown.push(a.title)
        continue
      }
      const bx = tx(Math.min(...xs))
      const by = ty(Math.min(...ys))
      const zone: Zone = { id, box: [bx, by, tx(Math.max(...xs)) - bx, ty(Math.max(...ys)) - by].map(r4) }
      if (a.shape === 'poly') zone.poly = pts.flatMap(([x, y]) => [r4(tx(x)), r4(ty(y))])
      if (a.shape === 'circle') zone.round = true
      if (a.link) zone.link = a.link
      zones.push(zone)
    }
    if (!zones.length) continue
    // Image commune aux jeux d'une même région
    const file = `region-${slug(m.src.split('/').pop()! + (m.crop ? `-${m.region}` : ''))}.webp`
    await sharp(join(PE, `${m.src}.webp`))
      .extract({ left: x0, top: y0, width: W, height: H })
      .webp(m.src === 'registered/hisui' ? { quality: 88 } : { lossless: true })
      .toFile(join(OUT, file))
    out.push({ file, w: W, h: H, region: m.region, key: slug(m.region), source: conf.source ?? 'Pokéarth (Serebii)', zones })
  }
  // Vue d'ensemble : seulement les îles qui ont une carte dans ce jeu
  for (const m of out) m.zones = m.zones.filter((z) => !z.link || out.some((o) => o.key === z.link))
  const missing = [...new Set(unknown)]
  console.log(`  ${game} : ${out.reduce((n, m) => n + m.zones.length, 0)} zones dessinées${missing.length ? ` ; non rattachées : ${missing.join(', ')}` : ''}`)
  return out
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
