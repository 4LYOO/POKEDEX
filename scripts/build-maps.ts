/**
 * Cartes des jeux (Town Map) et zones cliquables, à partir des images « Localisation … » de Poképédia
 * (www.pokepedia.fr) : chaque image montre la carte du jeu avec un lieu surligné.
 *
 * Pour un jeu et une taille d'image donnés :
 * - la médiane pixel par pixel de toutes les images redonne la carte sans surlignage ;
 * - la différence entre chaque image et cette médiane donne la zone du lieu (plus grande tache).
 *
 * Instantanés versionnés : data/maps/<jeu>-<n>.webp (carte) et data/maps/<jeu>.json (zones en fractions).
 * Usage : node scripts/build-maps.ts (après npm run world). Téléchargements groupés et espacés.
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import sharp from 'sharp'
import { gamesOf, GAME_CATEGORIES } from './build-world.ts'

const ROOT = process.cwd()
const CACHE = join(ROOT, '.cache/maps')
const OUT = join(ROOT, 'data/maps')
const API = 'https://www.pokepedia.fr/api.php'
const UA = 'pokedex-pwa-data-build/1.0 (instantané de données, usage personnel)'
const MIN_IMAGES = 6
const MAX_SIDE = 720 // calcul sur une copie réduite des grandes captures

type Img = { name: string; url: string; width: number; height: number }

const slug = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** « Localisation_Route_10_(Kanto)_RBJ.png » → { place: « Route 10 (Kanto) », code: « RBJ » }. */
export function parseImageName(name: string): { place: string; code: string | null; animated: boolean } {
  const base = name.replace(/^Localisation_/, '').replace(/\.(png|gif|jpg)$/i, '').replace(/_/g, ' ')
  const animated = /(^|\s)anim[ée](\s|$)/i.test(base)
  const cleaned = base.replace(/\s+anim[ée](?=\s|$)/i, '')
  const m = cleaned.match(/^(.*)\s(\S+)$/)
  if (m && gamesOf(m[2]).length) return { place: m[1].trim(), code: m[2], animated }
  return { place: cleaned.trim(), code: null, animated }
}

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

/** Adresse et taille d'images citées (requêtes imageinfo groupées par 50, mises en cache). */
async function fileInfo(list: { file: string; id: string }[]): Promise<{ img: Img; id: string }[]> {
  const cacheFile = join(CACHE, 'fileinfo.json')
  const cache: Record<string, Img | null> = existsSync(cacheFile) ? JSON.parse(readFileSync(cacheFile, 'utf8')) : {}
  const todo = [...new Set(list.map((x) => x.file.replace(/ /g, '_')))].filter((f) => !(f in cache))
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50)
    const params = new URLSearchParams({ action: 'query', prop: 'imageinfo', iiprop: 'url|size', titles: batch.map((f) => `Fichier:${f}`).join('|'), format: 'json', formatversion: '2' })
    const res = await fetch(`${API}?${params}`, { headers: { 'User-Agent': UA } })
    const json = (await res.json()) as { query: { pages: { title: string; imageinfo?: { url: string; width: number; height: number }[] }[] } }
    for (const p of json.query.pages) {
      const name = p.title.replace(/^(Fichier|File):/, '').replace(/ /g, '_')
      const ii = p.imageinfo?.[0]
      cache[name] = ii ? { name, url: ii.url, width: ii.width, height: ii.height } : null
    }
    for (const f of batch) if (!(f in cache)) cache[f] = null
    await new Promise((r) => setTimeout(r, 1000))
  }
  writeFileSync(cacheFile, JSON.stringify(cache))
  return list.map((x) => ({ img: cache[x.file.replace(/ /g, '_')], id: x.id })).filter((x): x is { img: Img; id: string } => !!x.img && /\.(png|gif)$/i.test(x.img.name))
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

/** Images RGB à la taille de calcul ; pour un GIF animé, toutes ses images. */
async function frames(buf: Buffer, w: number, h: number): Promise<Uint8Array[]> {
  const meta = await sharp(buf, { animated: true }).metadata()
  const pages = Math.min(meta.pages ?? 1, 8)
  const out: Uint8Array[] = []
  for (let p = 0; p < pages; p++) {
    const raw = await sharp(buf, { page: p }).removeAlpha().resize(w, h, { fit: 'fill', kernel: 'nearest' }).raw().toBuffer()
    out.push(new Uint8Array(raw))
  }
  return out
}

/**
 * Regroupe les images qui montrent la même carte : vignettes 32×24, distance moyenne entre vignettes ;
 * on prend à chaque fois l'image qui a le plus de voisines proches, avec ses voisines.
 */
export function clusters<T extends { frames: Uint8Array[] }>(list: T[], w: number, h: number): T[][] {
  const TW = 32
  const TH = 24
  const thumbs = list.map((d) => {
    const t = new Float32Array(TW * TH * 3)
    for (let y = 0; y < TH; y++)
      for (let x = 0; x < TW; x++) {
        const sx = Math.floor((x / TW) * w)
        const sy = Math.floor((y / TH) * h)
        for (let c = 0; c < 3; c++) t[(y * TW + x) * 3 + c] = d.frames[0][(sy * w + sx) * 3 + c]
      }
    return t
  })
  const dist = (a: Float32Array, b: Float32Array) => {
    let s = 0
    for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i])
    return s / a.length
  }
  let remaining = list.map((_, i) => i)
  const out: T[][] = []
  while (remaining.length >= MIN_IMAGES) {
    const near = remaining.map((i) => remaining.filter((j) => dist(thumbs[i], thumbs[j]) < 32))
    const best = near.reduce((a, b) => (b.length > a.length ? b : a))
    if (best.length < MIN_IMAGES) break
    out.push(best.map((i) => list[i]))
    remaining = remaining.filter((i) => !best.includes(i))
  }
  return out
}

/** Médiane pixel par pixel (par canal). */
export function median(images: Uint8Array[]): Uint8Array {
  const n = images.length
  const out = new Uint8Array(images[0].length)
  const tmp = new Uint8Array(n)
  for (let i = 0; i < out.length; i++) {
    for (let k = 0; k < n; k++) tmp[k] = images[k][i]
    tmp.sort()
    out[i] = tmp[n >> 1]
  }
  return out
}

/** Plus grande tache de pixels différents de la carte de base → boîte [x, y, l, h] en pixels. */
/** Pixels différents de la carte de base, toutes images d'animation confondues. */
export function diffMask(frameList: Uint8Array[], base: Uint8Array, w: number, h: number): Uint8Array {
  const mask = new Uint8Array(w * h)
  for (const f of frameList)
    for (let i = 0; i < w * h; i++) {
      const d = Math.max(Math.abs(f[i * 3] - base[i * 3]), Math.abs(f[i * 3 + 1] - base[i * 3 + 1]), Math.abs(f[i * 3 + 2] - base[i * 3 + 2]))
      if (d > 48) mask[i] = 1
    }
  return mask
}

/**
 * Zone d'un lieu : plus grande tache de pixels différents, hors pixels « bruyants » (qui changent dans beaucoup
 * d'images : nom du lieu, panneau d'information, curseur), propres à l'interface et non au lieu.
 */
export function zoneOf(mask0: Uint8Array, noisy: Uint8Array, w: number, h: number): [number, number, number, number] | null {
  const mask = mask0.map((v, i) => (v && !noisy[i] ? 1 : 0))
  const seen = new Uint8Array(w * h)
  let best: { n: number; box: [number, number, number, number] } | null = null
  for (let start = 0; start < w * h; start++) {
    if (!mask[start] || seen[start]) continue
    let n = 0
    let x0 = w,
      y0 = h,
      x1 = 0,
      y1 = 0
    const stack = [start]
    seen[start] = 1
    while (stack.length) {
      const i = stack.pop()!
      const x = i % w
      const y = (i / w) | 0
      n++
      if (x < x0) x0 = x
      if (y < y0) y0 = y
      if (x > x1) x1 = x
      if (y > y1) y1 = y
      for (const j of [i - 1, i + 1, i - w, i + w]) {
        if (j < 0 || j >= w * h || seen[j] || !mask[j]) continue
        if ((j === i - 1 && x === 0) || (j === i + 1 && x === w - 1)) continue
        seen[j] = 1
        stack.push(j)
      }
    }
    if (!best || n > best.n) best = { n, box: [x0, y0, x1 - x0 + 1, y1 - y0 + 1] }
  }
  if (!best || best.n < 3) return null
  // Tache démesurée : image mal alignée avec la carte de base
  if (best.box[2] * best.box[3] > w * h * 0.12) return null
  return best.box
}

// ---------------------------------------------------------------- Rouge / Bleu / Jaune (décompilation pokered)

/** Entrées de la carte de Kanto (Gén. 1) : nom anglais et case (x, y) de 8 px. */
export function parseTownMapEntries(asm: string): { name: string; x: number; y: number }[] {
  const out: { name: string; x: number; y: number }[] = []
  for (const m of asm.matchAll(/^\s*outdoor_map\s+(\d+),\s*(\d+),\s*(\w+)Name(?!.*unused)/gm)) out.push({ x: +m[1], y: +m[2], name: m[3] })
  for (const m of asm.matchAll(/^\s*indoor_map\s+\w+,\s*(\d+),\s*(\d+),\s*(\w+)Name/gm)) out.push({ x: +m[1], y: +m[2], name: m[3] })
  return out
}
const camel = (s: string) =>
  s
    .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
    .replace(/([0-9])([A-Z])/g, '$1 $2')
    .replace(/^Mount /, 'Mt. ')
const GEN1_ALIASES: Record<string, string> = { 'Route 19': 'Sea Route 19', 'Route 20': 'Sea Route 20', 'Route 21': 'Sea Route 21', 'Pokemon League': 'Indigo Plateau', 'Pokemon Tower': 'Pokémon Tower', 'Pokemon Mansion': 'Pokémon Mansion' }
/** Lieux dont le nom anglais ne se retrouve pas tel quel dans PokéAPI. */
const GEN1_FR: Record<string, string> = {
  DiglettsCave: 'Grotte Taupiqueur',
  RocketHQ: 'Repaire Rocket',
  SilphCo: 'Sylphe SARL',
  PowerPlant: 'Centrale abandonnée',
  UndergroundPath: 'Souterrain',
  PokemonMansion: 'Manoir Pokémon',
  PokemonTower: 'Tour Pokémon',
  SeafoamIslands: 'Îles Écume',
  CeruleanCave: 'Caverne Azurée',
  SafariZone: 'Parc Safari',
  VictoryRoad: 'Route Victoire',
  ViridianForest: 'Forêt de Jade',
  MountMoon: 'Mont Sélénite',
  SSAnne: "L'Océane",
  PokemonLeague: 'Plateau Indigo',
}
const loose = (s: string) => slug(s).replace(/-/g, '')

async function gen1Map(game: string, all: Img[], places: { id: string; name: string }[]) {
  const SRC = JSON.parse(readFileSync(join(ROOT, 'data/source.json'), 'utf8')).pokered
  const asmFile = join(CACHE, 'town_map_entries.asm')
  if (!existsSync(asmFile)) {
    const res = await fetch(`https://raw.githubusercontent.com/pret/pokered/${SRC.commit}/data/maps/town_map_entries.asm`)
    writeFileSync(asmFile, await res.text())
  }
  const entries = parseTownMapEntries(readFileSync(asmFile, 'utf8'))
  // Carte de base : médiane des images « … RBJ » de Poképédia
  const imgs = all.filter((i) => /_RBJ\.png$/.test(i.name) && i.width === 160 && i.height === 136)
  if (imgs.length < MIN_IMAGES) return null
  const W = 160
  const H = 136
  const decoded: { name: string; frame: Uint8Array }[] = []
  for (const img of imgs) decoded.push({ name: img.name, frame: (await frames(await download(img), W, H))[0] })
  const base = median(decoded.map((d) => d.frame))
  // Noms anglais → lieux du jeu (via les noms de PokéAPI)
  const locs = JSON.parse(readFileSync(join(ROOT, 'public/data/locations.json'), 'utf8')).locations as Record<string, { n: { fr: string; en: string }; r?: string }>
  const frOf = new Map(Object.values(locs).filter((l) => l.r === 'kanto').map((l) => [loose(l.n.en), l.n.fr]))
  const placeOf = new Map(places.map((p) => [loose(p.name), p.id]))
  const resolve = (label: string) => {
    const en = GEN1_ALIASES[camel(label)] ?? camel(label)
    const fr = GEN1_FR[label] ?? frOf.get(loose(en))
    return (fr && placeOf.get(loose(fr))) ?? placeOf.get(loose(en)) ?? null
  }
  // Calibration mesurée sur la carte de Poképédia (centres des carrés de villes : Bourg Palette (2, 11) →
  // (36, 91), Azuria (10, 2) → (100, 19.5), Lavanville (14, 5) → (132, 44)) : 8 px par case, origine (16, 0)
  const ox = 16
  const oy = 0
  const offsets = [[ox, oy]]
  const zones: { id: string; box: number[] }[] = []
  const unknown: string[] = []
  for (const e of entries) {
    const id = resolve(e.name)
    if (!id) {
      unknown.push(e.name)
      continue
    }
    if (zones.some((z) => z.id === id)) continue
    const x = e.x * 8 + ox
    const y = e.y * 8 + oy
    zones.push({ id, box: [x / W, y / H, 8 / W, 8 / H].map((v) => Math.round(v * 10000) / 10000) })
  }
  const file = `${game}-kanto-gen1.webp`
  await sharp(Buffer.from(base), { raw: { width: W, height: H, channels: 3 } })
    .webp({ lossless: true })
    .toFile(join(OUT, file))
  console.log(`  ${game} : ${offsets.length ? 'calibrée' : ''} ; non reconnus : ${unknown.join(', ') || 'aucun'}`)
  return { file, w: W, h: H, region: 'Kanto', zones }
}

async function main() {
  const all = (await inventory()).filter((i) => /\.(png|gif)$/i.test(i.name))
  mkdirSync(OUT, { recursive: true })
  const summary: string[] = []
  for (const [game] of GAME_CATEGORIES) {
    const worldFile = join(ROOT, 'data/world', `${game}.json`)
    if (!existsSync(worldFile)) continue
    const places = (JSON.parse(readFileSync(worldFile, 'utf8')) as { places: { id: string; name: string; region?: string; img?: string[] }[] }).places
    const regionOf = new Map(places.map((p) => [p.id, p.region ?? '']))
    const ids = new Set(places.map((p) => p.id))
    const byName = new Map(places.map((p) => [slug(p.name), p.id]))
    // Images citées par l'infobox des lieux (noms hors convention, ex. « Carte Route 201.gif »)
    const cited = await fileInfo(places.flatMap((p) => (p.img ?? []).map((f) => ({ file: f, id: p.id }))))
    // Images de ce jeu : code du jeu, ou sans code si le lieu fait partie du jeu
    const fromInfobox = cited.map(({ img, id }) => {
      const { code, animated } = parseImageName(img.name.replace(/^Carte_/, 'Localisation_'))
      return { img, place: id as string | null, code: code && gamesOf(code).includes(game) ? code : null, animated }
    })
    const known = new Set(all.map((i) => i.name))
    const candidates = all
      .map((img) => ({ img, ...parseImageName(img.name) }))
      .filter((x) => !x.animated && (x.code ? gamesOf(x.code).includes(game) : true))
      .map((x) => ({ ...x, place: ids.has(slug(x.place)) ? slug(x.place) : (byName.get(slug(x.place)) ?? null) }))
      .filter((x) => x.place && (x.code || ids.has(x.place)))
      .concat(fromInfobox.filter((x) => !known.has(x.img.name) && !x.animated))
    // Images propres au jeu (avec son code) en priorité ; sans code seulement si le jeu n'en a pas assez
    const coded = candidates.filter((c) => c.code)
    if (coded.length >= MIN_IMAGES) candidates.splice(0, candidates.length, ...coded)
    // Groupes de même taille : une carte par groupe (ex. Johto et Kanto, îles d'Alola)
    const groups = new Map<string, typeof candidates>()
    for (const c of candidates) {
      const k = `${c.img.width}x${c.img.height}`
      groups.set(k, [...(groups.get(k) ?? []), c])
    }
    const maps: { file: string; w: number; h: number; region: string; zones: { id: string; box: number[] }[] }[] = []
    const sorted = [...groups.values()].filter((g) => g.length >= MIN_IMAGES).sort((a, b) => b.length - a.length)
    for (const group of sorted) {
      // Une image par lieu : avec code du jeu de préférence
      const perPlace = new Map<string, (typeof group)[number]>()
      for (const c of group) if (!perPlace.has(c.place!) || c.code) perPlace.set(c.place!, c)
      const list = [...perPlace.values()]
      if (list.length < MIN_IMAGES) continue
      const { width, height } = list[0].img
      const scale = Math.min(1, MAX_SIDE / Math.max(width, height))
      const w = Math.round(width * scale)
      const h = Math.round(height * scale)
      const decoded: { id: string; frames: Uint8Array[]; buf: Buffer }[] = []
      for (const c of list) {
        try {
          const buf = await download(c.img)
          decoded.push({ id: c.place!, frames: await frames(buf, w, h), buf })
        } catch (e) {
          console.warn(`  ${c.img.name} ignorée : ${(e as Error).message}`)
        }
      }
      // Plusieurs cartes de même taille (ex. Johto et Kanto) : regroupement par ressemblance
      for (const cluster of clusters(decoded, w, h)) {
        const base = median(cluster.map((d) => d.frames[0]))
        const masks = cluster.map((d) => diffMask(d.frames, base, w, h))
        // Alignement : sur une vraie carte commune, chaque image ne diffère de la médiane que sur une petite surface
        const drift = masks.reduce((a, m) => a + m.reduce((x, v) => x + v, 0) / (w * h), 0) / masks.length
        if (drift > 0.12 && width > 400) {
          console.log(`  ${game} ${width}×${height} : images non alignées (${Math.round(drift * 100)} % de pixels différents), carte écartée`)
          continue
        }
        const count = new Uint16Array(w * h)
        for (const m of masks) for (let i = 0; i < m.length; i++) count[i] += m[i]
        const limit = Math.max(3, Math.round(cluster.length * 0.2))
        const noisy = count.map((c) => (c > limit ? 1 : 0)) as unknown as Uint8Array
        const zones = cluster
          .map((d, k) => ({ id: d.id, box: zoneOf(masks[k], noisy, w, h) }))
          .filter((z): z is { id: string; box: [number, number, number, number] } => z.box !== null)
          .map((z) => ({ id: z.id, box: z.box.map((v, i) => Math.round((v / (i % 2 ? h : w)) * 10000) / 10000) }))
        // Carte inexploitable (images non alignées) : on garde le plan schématique
        if (zones.length < Math.max(MIN_IMAGES / 2, cluster.length * 0.5)) {
          console.log(`  ${game} ${width}×${height} : ${zones.length}/${cluster.length} zones, carte écartée`)
          continue
        }
        // Carte de base à la taille d'origine (médiane recalculée en pleine résolution si réduite)
        const fullBase =
          scale === 1 ? base : median(await Promise.all(cluster.slice(0, 40).map(async (d) => (await frames(d.buf, width, height))[0])))
        const file = `${game}-${slug(`${width}x${height}-${cluster[0].id}`)}.webp`
        await sharp(Buffer.from(fullBase), { raw: { width, height, channels: 3 } })
          .webp({ lossless: true })
          .toFile(join(OUT, file))
        // Nom de la carte : région la plus représentée parmi ses lieux
        const tally = new Map<string, number>()
        for (const z of zones) {
          const r = regionOf.get(z.id)
          if (r) tally.set(r, (tally.get(r) ?? 0) + 1)
        }
        const region = [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? ''
        // Doublon (mêmes lieux sur une autre variante de la carte) : on garde la plus complète
        const ids = new Set(zones.map((z) => z.id))
        const twin = maps.find((m) => m.zones.filter((z) => ids.has(z.id)).length > Math.min(m.zones.length, zones.length) * 0.5)
        if (twin && twin.zones.length >= zones.length) continue
        if (twin) maps.splice(maps.indexOf(twin), 1)
        maps.push({ file, w: width, h: height, region, zones })
        console.log(`    carte ${width}×${height} : ${[...tally].map(([r, n]) => `${r} ${n}`).join(', ')}`)
      }
    }
    // Cartes complètes recalées : elles remplacent les cartes reconstituées par médiane
    const registered = await registeredMaps(game, places)
    if (registered?.length) maps.splice(0, maps.length, ...registered)
    // Rouge/Bleu et Jaune : positions exactes de la décompilation
    if ((game === 'red-blue' || game === 'yellow') && !maps.length) {
      const m = await gen1Map(game, all, places)
      if (m) maps.push(m)
    }
    // Fichiers d'images des cartes retenues seulement
    for (const f of readdirSync(OUT)) if (f.startsWith(`${game}-`) && f.endsWith('.webp') && !maps.some((m) => m.file === f)) rmSync(join(OUT, f))
    if (maps.length) writeFileSync(join(OUT, `${game}.json`), JSON.stringify({ game, source: 'Poképédia (www.pokepedia.fr)', maps }))
    summary.push(`${game} : ${maps.map((m) => `${m.region || '?'} ${m.w}×${m.h} (${m.zones.length} lieux)`).join(', ') || 'aucune carte'}`)
    console.log(summary.at(-1))
  }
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
const REGISTERED: Record<string, { code: string; bases: string[]; maps: { base: number; region: string; crop?: number[] }[] }> = {
  'scarlet-violet': {
    code: 'EV',
    bases: ['paldea.webp', 'kitakami.webp', 'terarium.webp'],
    maps: [
      { base: 0, region: 'Paldea' },
      { base: 1, region: 'Kitakami' },
      { base: 2, region: 'Institut Myrtille (Terarium)' },
    ],
  },
  'sword-shield': {
    code: 'EB',
    bases: ['galar.webp', 'isleofarmor.webp'],
    maps: [
      { base: 0, region: 'Galar', crop: [0, 0, 0.56, 0.72] },
      { base: 0, region: 'Couronneige', crop: [0, 0.72, 0.56, 1] },
      { base: 1, region: 'Isolarmure', crop: [0.2, 0, 0.82, 1] },
    ],
  },
}
const REG = join(ROOT, 'data/maps/registered')
const PIN = 0.022 // côté de la zone tactile autour d'un point (fraction de la largeur)

async function registeredMaps(game: string, places: { id: string; name: string }[]) {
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
          if (prefix) return { id: prefix, chain: true }
          const longer = sorted.filter((id) => id.startsWith(`${slugName}-`))
          return longer.length === 1 ? { id: longer[0], chain: false } : null
        })()
      const best = new Map<string, { x: number; y: number; inliers: number; id: string; minor: boolean }>()
      for (const z of data.zones) {
        if (z.base !== bi || !inCrop(z)) continue
        const r = resolveSlug(z.slug)
        if (!r) continue
        const key = r.chain ? z.slug : r.id
        const local = { x: (z.x - cx0) / (cx1 - cx0), y: (z.y - cy0) / (cy1 - cy0) }
        if ((best.get(key)?.inliers ?? 0) < z.inliers) best.set(key, { ...z, ...local, id: r.id, minor: r.chain })
      }
      const ratio = meta.width! / meta.height!
      const zones = [...best.values()].map((z) => ({
        id: z.id,
        ...(z.minor ? { minor: true } : {}),
        box: [z.x - PIN / 2, z.y - (PIN * ratio) / 2, PIN, PIN * ratio].map((v) => Math.round(v * 10000) / 10000),
      }))
      if (zones.length) out.push({ file, w: meta.width, h: meta.height, region: m.region, pins: true, zones })
    }
    return out
  }
  if (game === 'black-2-white-2') {
    const data = JSON.parse(readFileSync(join(REG, 'unova-b2w2.json'), 'utf8')) as { width: number; height: number; areas: { title: string; coords: number[] }[] }
    const locs = JSON.parse(readFileSync(join(ROOT, 'public/data/locations.json'), 'utf8')).locations as Record<string, { n: { fr: string; en: string }; r?: string }>
    const frOf = new Map(Object.values(locs).filter((l) => l.r === 'unova').map((l) => [loose(l.n.en), l.n.fr]))
    const placeOf = new Map(places.map((p) => [loose(p.name), p.id]))
    const zones: { id: string; box: number[] }[] = []
    const unknown: string[] = []
    for (const a of data.areas) {
      const fr = UNOVA_FR[a.title] ?? frOf.get(loose(a.title))
      const id = (fr && placeOf.get(loose(fr))) ?? placeOf.get(loose(a.title)) ?? null
      if (!id) {
        unknown.push(a.title)
        continue
      }
      const xs = a.coords.filter((_, i) => i % 2 === 0)
      const ys = a.coords.filter((_, i) => i % 2 === 1)
      const box = [Math.min(...xs) / data.width, Math.min(...ys) / data.height, (Math.max(...xs) - Math.min(...xs) + 1) / data.width, (Math.max(...ys) - Math.min(...ys) + 1) / data.height]
      // Plusieurs zones pour un même lieu (Route 23…) : boîte englobante
      const prev = zones.find((z) => z.id === id)
      if (prev) {
        const x0 = Math.min(prev.box[0], box[0])
        const y0 = Math.min(prev.box[1], box[1])
        prev.box = [x0, y0, Math.max(prev.box[0] + prev.box[2], box[0] + box[2]) - x0, Math.max(prev.box[1] + prev.box[3], box[1] + box[3]) - y0]
      } else zones.push({ id, box })
    }
    const file = `${game}-unova.webp`
    writeFileSync(join(OUT, file), readFileSync(join(REG, 'unova-b2w2.webp')))
    console.log(`  ${game} : zones de Pokéarth non rattachées : ${unknown.join(', ') || 'aucune'}`)
    return [{ file, w: data.width, h: data.height, region: 'Unys', zones: zones.map((z) => ({ id: z.id, box: z.box.map((v) => Math.round(v * 10000) / 10000) })) }]
  }
  return null
}

/** Noms anglais de Pokéarth dont la traduction n'est pas dans PokéAPI telle quelle. */
const UNOVA_FR: Record<string, string> = {
  PWT: 'Pokémon World Tournament',
  'Pokémon League': 'Ligue Pokémon',
  "N's Castle": 'Palais de N',
  'Plasma Frigate': 'Frégate Plasma',
  'Floccesy Town': 'Pavonnay',
  'Liberty Island': 'Île Liberté',
}

/** Jeux sans carte exploitable qui partagent la carte d'un autre jeu (mêmes îles d'Alola). */
const SHARED_MAPS: [string, string][] = [['sun-moon', 'ultra-sun-ultra-moon']]

function shareMaps() {
  for (const [game, from] of SHARED_MAPS) {
    const src = join(OUT, `${from}.json`)
    if (existsSync(join(OUT, `${game}.json`)) || !existsSync(src)) continue
    const ids = new Set((JSON.parse(readFileSync(join(ROOT, 'data/world', `${game}.json`), 'utf8')) as { places: { id: string }[] }).places.map((p) => p.id))
    const data = JSON.parse(readFileSync(src, 'utf8')) as { maps: { zones: { id: string }[] }[] }
    const maps = data.maps.map((m) => ({ ...m, zones: m.zones.filter((z) => ids.has(z.id)) })).filter((m) => m.zones.length)
    writeFileSync(join(OUT, `${game}.json`), JSON.stringify({ game, source: 'Poképédia (www.pokepedia.fr)', sharedFrom: from, maps }))
    console.log(`${game} : cartes de ${from} (${maps.reduce((a, m) => a + m.zones.length, 0)} lieux)`)
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main()
  shareMaps()
}
