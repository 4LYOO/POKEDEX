/**
 * Images du Pokédex : téléchargées depuis PokeAPI/sprites (commit figé dans data/source.json),
 * converties en WebP et redimensionnées, puis servies par l'appli elle-même.
 *
 *   public/img/thumb/<id>.webp  miniature de liste (incluse d'office, mise en cache à l'installation)
 *   public/img/art/<id>.webp    artwork officiel 400 px (téléchargeable depuis les réglages)
 *   public/img/shiny/<id>.webp  artwork shiny 400 px (idem)
 *
 * Seul le résultat converti est conservé : une image déjà présente n'est pas retéléchargée.
 * Produit aussi public/data/images.json (disponibilité et poids) et complète data/REPORT.md.
 *
 * Usage : node scripts/build-images.ts   (après scripts/build-data.ts)
 */
import { appendFileSync, existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import sharp from 'sharp'

const ROOT = process.cwd()
const SOURCE = JSON.parse(readFileSync(join(ROOT, 'data/source.json'), 'utf8'))
const BASE = `https://raw.githubusercontent.com/PokeAPI/sprites/${SOURCE.sprites.commit}/sprites/pokemon`
const OUT = join(ROOT, 'public/img')
const CONCURRENCY = 16

type Kind = 'thumb' | 'art' | 'shiny'
/**
 * Sources par ordre de préférence. Repli : rendu officiel « HOME » de la même forme quand l'illustration ou la
 * miniature manque (ex. Méga-Zygarde, Méga-Nigirigon en shiny).
 */
const KINDS: Record<Kind, { paths: (id: number) => string[]; size: number; quality: number }> = {
  thumb: { paths: (id) => [`${id}.png`, `other/home/${id}.png`], size: 96, quality: 90 },
  art: { paths: (id) => [`other/official-artwork/${id}.png`, `other/home/${id}.png`], size: 400, quality: 80 },
  shiny: { paths: (id) => [`other/official-artwork/shiny/${id}.png`, `other/home/shiny/${id}.png`], size: 400, quality: 80 },
}

async function download(url: string): Promise<Buffer | null> {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url)
      if (res.status === 404) return null
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return Buffer.from(await res.arrayBuffer())
    } catch (e) {
      if (attempt === 3) throw e
      await new Promise((r) => setTimeout(r, 500 * 2 ** attempt))
    }
  }
  return null
}

async function convert(kind: Kind, id: number): Promise<'ok' | 'cached' | 'missing'> {
  const file = join(OUT, kind, `${id}.webp`)
  if (existsSync(file) && statSync(file).size > 0) return 'cached'
  const { paths, size, quality } = KINDS[kind]
  let png: Buffer | null = null
  for (const path of paths(id)) if ((png = await download(`${BASE}/${path}`))) break
  if (!png) return 'missing'
  let img = sharp(png).trim({ threshold: 1 })
  img = img.resize(size, size, { fit: 'inside', withoutEnlargement: true, kernel: kind === 'thumb' ? 'nearest' : 'lanczos3' })
  await img.webp({ quality, effort: 5, alphaQuality: 90 }).toFile(file)
  return 'ok'
}

async function main() {
  const core = JSON.parse(readFileSync(join(ROOT, 'public/data/core.json'), 'utf8'))
  const ids: number[] = core.pokemon.map((p: { id: number }) => p.id)
  const names = new Map<number, string>(
    core.pokemon.map((p: { id: number; sp: number; n?: { fr: string } }) => [
      p.id,
      p.n?.fr ?? core.species.find((s: { id: number }) => s.id === p.sp)?.n.fr,
    ]),
  )

  const jobs: [Kind, number][] = []
  for (const kind of Object.keys(KINDS) as Kind[]) {
    mkdirSync(join(OUT, kind), { recursive: true })
    for (const id of ids) jobs.push([kind, id])
  }

  const available: Record<Kind, number[]> = { thumb: [], art: [], shiny: [] }
  const missing: Record<Kind, number[]> = { thumb: [], art: [], shiny: [] }
  let done = 0
  let fetched = 0
  const t0 = Date.now()
  const queue = [...jobs]
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (queue.length) {
        const [kind, id] = queue.shift()!
        const result = await convert(kind, id)
        if (result === 'missing') missing[kind].push(id)
        else available[kind].push(id)
        if (result === 'ok') fetched++
        if (++done % 250 === 0) process.stdout.write(`  ${done}/${jobs.length} images\n`)
      }
    }),
  )

  const bytes = {} as Record<Kind, number>
  for (const kind of Object.keys(KINDS) as Kind[]) {
    available[kind].sort((a, b) => a - b)
    missing[kind].sort((a, b) => a - b)
    bytes[kind] = available[kind].reduce((sum, id) => sum + statSync(join(OUT, kind, `${id}.webp`)).size, 0)
  }
  writeFileSync(join(ROOT, 'public/data/images.json'), JSON.stringify({ bytes, missing }))

  const mb = (n: number) => `${(n / 1024 / 1024).toFixed(1)} Mo`
  console.log(`\nImages prêtes en ${((Date.now() - t0) / 1000).toFixed(0)} s (${fetched} téléchargées, le reste en cache)`)
  for (const kind of Object.keys(KINDS) as Kind[])
    console.log(`  ${kind.padEnd(6)} ${String(available[kind].length).padStart(5)} images  ${mb(bytes[kind])}  (${missing[kind].length} manquantes)`)

  const lines = ['## Images', '', '| Type | Disponibles | Manquantes | Poids |', '|---|---:|---:|---:|']
  const label: Record<Kind, string> = { thumb: 'Miniatures', art: 'Artworks', shiny: 'Artworks shiny' }
  for (const kind of Object.keys(KINDS) as Kind[])
    lines.push(`| ${label[kind]} | ${available[kind].length} | ${missing[kind].length} | ${mb(bytes[kind])} |`)
  for (const kind of Object.keys(KINDS) as Kind[])
    if (missing[kind].length)
      lines.push('', `${label[kind]} manquantes : ${missing[kind].map((id) => `${names.get(id)} (${id})`).join(', ')}.`)
  appendFileSync(join(ROOT, 'data/REPORT.md'), lines.join('\n') + '\n')
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
