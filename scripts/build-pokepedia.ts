/**
 * Descriptions du Pokédex en français absentes de PokéAPI, relevées sur Poképédia (www.pokepedia.fr,
 * contenu sous licence CC BY-NC-SA) via son API MediaWiki publique, par lots de 50 pages.
 *
 * - Générations 1 à 5 : sous-pages « <Nom>/Génération_N » (PokéAPI n'a que l'anglais pour ces jeux) ;
 * - jeux récents (Légendes Arceus, Légendes Z-A…) : page principale du Pokémon.
 *
 * Instantané versionné : data/pokepedia/flavor.json, fusionné par build-data (uniquement là où PokéAPI
 * n'a pas de texte français). Usage : node scripts/build-pokepedia.ts (après npm run data:json).
 */
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const ROOT = process.cwd()
const CACHE = join(ROOT, '.cache/pokepedia')
const OUT = join(ROOT, 'data/pokepedia/flavor.json')
const API = 'https://www.pokepedia.fr/api.php'
const UA = 'pokedex-pwa-data-build/1.0 (instantané de données, usage personnel)'

/** Codes de jeux de Poképédia ({{Jeu|…}}) → versions PokéAPI, par page (génération ou page principale). */
export const CODES: Record<string, Record<string, string[]>> = {
  '1': { RB: ['red', 'blue'], R: ['red'], B: ['blue'], J: ['yellow'] },
  '2': { OA: ['gold', 'silver'], O: ['gold'], A: ['silver'], C: ['crystal'] },
  '3': {
    RS: ['ruby', 'sapphire'],
    Ru: ['ruby'],
    Sa: ['sapphire'],
    E: ['emerald'],
    É: ['emerald'],
    Em: ['emerald'],
    RFVF: ['firered', 'leafgreen'],
    RF: ['firered'],
    VF: ['leafgreen'],
  },
  '4': { DPP: ['diamond', 'pearl', 'platinum'], DP: ['diamond', 'pearl'], D: ['diamond'], P: ['pearl'], Pt: ['platinum'], HGSS: ['heartgold', 'soulsilver'], HG: ['heartgold'], SS: ['soulsilver'] },
  '5': {
    NB: ['black', 'white'],
    No: ['black'],
    Bl: ['white'],
    N: ['black'],
    B: ['white'],
    N2B2: ['black-2', 'white-2'],
    No2: ['black-2'],
    Bl2: ['white-2'],
    N2: ['black-2'],
    B2: ['white-2'],
  },
  main: { LPA: ['legends-arceus'], LPZA: ['legends-za'], MD: ['mega-dimension'], LPZAMD: ['mega-dimension'] },
}

// ---------------------------------------------------------------- Texte

/** Wikitexte → texte brut (modèles courants de Poképédia). */
export function cleanWikitext(raw: string): string {
  let t = raw
  t = t.replace(/<ref[^>]*\/>/g, '').replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '')
  t = t.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')
  // « Cible{{!}}Texte affiché » ({{!}} = barre verticale) : on garde le texte affiché
  t = t.replace(/[^|{}[\]\n]*\{\{!\}\}/g, '')
  // Modèles imbriqués : on traite de l'intérieur vers l'extérieur
  for (let i = 0; i < 6 && t.includes('{{'); i++)
    t = t.replace(/\{\{([^{}]*)\}\}/g, (_, inner: string) => {
      const [name, ...args] = inner.split('|')
      const n = name.trim().toLowerCase()
      if (n === 'pcap' || n === 'sc' || n === 'petites capitales') return args[0] ?? ''
      if (n === 'infobulle') return args[0] === '*' ? '' : (args[0] ?? '')
      if (n === 'pokémon' || n === 'p' || n === 'capacité' || n === 'objet' || n === 'type' || n === 'lien') return args.at(-1) ?? args[0] ?? ''
      return '' // modèle inconnu : retiré
    })
  t = t.replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')
  t = t.replace(/'''?/g, '').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ')
  // Apostrophe typographique, comme dans les noms de PokéAPI (« Grotte de l’Îlot », « Combat d’Arène »)
  t = t.replace(/(?<=[A-Za-zÀ-ÿ])'(?=[A-Za-zÀ-ÿ])/g, '’')
  return t.trim()
}

/** Descriptions d'une page : { code de jeu: texte }, première forme seulement (forme normale). */
export function parseDescriptions(wikitext: string): Record<string, string> {
  const start = wikitext.search(/^={2,3}\s*Descriptions du (?:\[\[)?Pokédex(?:\]\])?\s*={2,3}\s*$/m)
  if (start < 0) return {}
  const level = wikitext.slice(start).match(/^(=+)/)![1].length
  const rest = wikitext.slice(start).split('\n').slice(1)
  const out: Record<string, string> = {}
  let code: string[] | null = null
  let formSections = 0
  for (const line of rest) {
    const h = line.match(/^(=+)\s*(.*?)\s*=+\s*$/)
    if (h) {
      if (h[1].length <= level) break // fin de la section
      formSections++
      if (formSections > 1) break // autres formes : ignorées
      continue
    }
    // « ;{{Jeu|NB}} et {{Jeu|N2B2}} » : plusieurs jeux pour un même texte
    if (/^;\s*\{\{jeu\|/i.test(line)) {
      code = [...line.matchAll(/\{\{jeu\|([^}]*)\}\}/gi)].flatMap((m) => m[1].split('|').map((x) => x.trim()))
      continue
    }
    if (line.startsWith(';')) {
      code = null
      continue
    }
    const text = line.match(/^:\s*(.*)$/)
    if (text && code) {
      const clean = cleanWikitext(text[1])
      if (clean) for (const c of code) out[c] ??= clean
    }
  }
  return out
}

// ---------------------------------------------------------------- Téléchargement

type Page = { title: string; missing?: boolean; revisions?: { slots: { main: { content: string } } }[] }

export async function fetchPages(titles: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>()
  mkdirSync(CACHE, { recursive: true })
  const todo: string[] = []
  for (const t of titles) {
    const f = join(CACHE, createHash('sha1').update(t).digest('hex') + '.json')
    if (existsSync(f)) {
      const v = JSON.parse(readFileSync(f, 'utf8'))
      if (v.content) out.set(t, v.content)
    } else todo.push(t)
  }
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50)
    const params = new URLSearchParams({ action: 'query', prop: 'revisions', rvprop: 'content', rvslots: 'main', redirects: '1', format: 'json', formatversion: '2', titles: batch.join('|') })
    const res = await fetch(`${API}?${params}`, { headers: { 'User-Agent': UA } })
    if (!res.ok) throw new Error(`Poképédia : HTTP ${res.status}`)
    const json = (await res.json()) as { query: { pages: Page[]; normalized?: { from: string; to: string }[]; redirects?: { from: string; to: string }[] } }
    const alias = new Map<string, string>()
    for (const n of json.query.normalized ?? []) alias.set(n.to, n.from)
    for (const r of json.query.redirects ?? []) alias.set(r.to, alias.get(r.from) ?? r.from)
    for (const p of json.query.pages) {
      const asked = alias.get(p.title) ?? p.title
      const content = p.revisions?.[0]?.slots.main.content ?? null
      writeFileSync(join(CACHE, createHash('sha1').update(asked).digest('hex') + '.json'), JSON.stringify({ title: asked, content }))
      if (content) out.set(asked, content)
    }
    process.stdout.write(`\r  Poképédia : ${Math.min(i + 50, todo.length)}/${todo.length} pages`)
    await new Promise((r) => setTimeout(r, 1000)) // une requête par seconde au plus
  }
  if (todo.length) process.stdout.write('\n')
  return out
}

// ---------------------------------------------------------------- Assemblage

async function main() {
  const core = JSON.parse(readFileSync(join(ROOT, 'public/data/core.json'), 'utf8')) as { species: { id: number; gen: number; n: { fr: string } }[] }
  const pages: { sp: number; ctx: string; title: string }[] = []
  for (const s of core.species) {
    pages.push({ sp: s.id, ctx: 'main', title: s.n.fr })
    for (let g = s.gen; g <= 5; g++) pages.push({ sp: s.id, ctx: String(g), title: `${s.n.fr}/Génération ${g}` })
  }
  const content = await fetchPages(pages.map((p) => p.title))
  const entries: Record<number, Record<string, string>> = {}
  const unknownCodes = new Map<string, number>()
  let missingPages = 0
  for (const p of pages) {
    const text = content.get(p.title)
    if (!text) {
      if (p.ctx !== 'main') missingPages++
      continue
    }
    for (const [code, desc] of Object.entries(parseDescriptions(text))) {
      const versions = CODES[p.ctx][code]
      if (!versions) {
        unknownCodes.set(`${p.ctx}:${code}`, (unknownCodes.get(`${p.ctx}:${code}`) ?? 0) + 1)
        continue
      }
      for (const v of versions) (entries[p.sp] ??= {})[v] ??= desc
    }
  }
  mkdirSync(join(ROOT, 'data/pokepedia'), { recursive: true })
  const data = { source: 'Poképédia (www.pokepedia.fr), CC BY-NC-SA', fetchedAt: new Date().toISOString().slice(0, 10), entries }
  writeFileSync(OUT, JSON.stringify(data))
  const count = Object.values(entries).reduce((a, e) => a + Object.keys(e).length, 0)
  console.log(`Descriptions Poképédia : ${count} textes pour ${Object.keys(entries).length} espèces ; sous-pages absentes : ${missingPages}`)
  if (unknownCodes.size) console.log('Codes ignorés :', [...unknownCodes].sort((a, b) => b[1] - a[1]).slice(0, 30).map(([k, n]) => `${k}×${n}`).join(' '))
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main()
