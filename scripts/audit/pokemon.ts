import { readFileSync } from 'node:fs'
import { entries } from '../showdown.ts'
const core = JSON.parse(readFileSync('public/data/core.json', 'utf8'))
const abil = JSON.parse(readFileSync('public/data/abilities.json', 'utf8')) as { id: number; n: { en: string } }[]
const abName = new Map(abil.map((a) => [a.id, a.n.en]))
const typeName = new Map(core.types.map((t: any) => [t.id, t.n.en]))
const dex = new Map(entries(readFileSync('.cache/showdown/data/pokedex.ts', 'utf8')).map((e) => [e.id, e]))
const id = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const issues: Record<string, string[]> = { types: [], stats: [], abilities: [], size: [], missing: [] }
let n = 0
for (const p of core.pokemon) {
  const alias = (k: string) => k.replace(/-female$/, 'f').replace(/-female-mega$/, 'fmega').replace(/-male-mega$/, 'mega').replace(/^necrozma-dusk$/, 'necrozma-duskmane').replace(/^necrozma-dawn$/, 'necrozma-dawnwings').replace(/-(combat|blaze|aqua)-breed$/, '-$1').replace(/-(wellspring|hearthflame|cornerstone)-mask$/, '-$1').replace(/-(blue|yellow|white)-plumage$/, '-$1').replace(/-cap$/, '').replace(/-totem-alola$/, '-alola-totem').replace(/-family-of-three$/, '-four').replace(/-amped-gmax$/, '-gmax').replace(/-single-strike-gmax$/, '-gmax')
  const sp = core.species.find((x: any) => x.id === p.sp)
  const e = dex.get(id(p.key)) ?? dex.get(id(alias(p.key))) ?? (p.def ? dex.get(id(sp.key)) : undefined) ?? dex.get(id(p.key.replace(/-(male|meteor|average|disguised|family-of-four|two-segment|green-plumage|zero|full-belly|ice|solo|baile|midday|amped|single-strike|incarnate|ordinary|aria|shield|altered|land|red-striped|standard|plant|normal|50|curly)$/, '')))
  if (!e) { issues.missing.push(p.key); continue }
  if (/CAP|Custom/.test(String(e.fields.isNonstandard ?? ''))) continue
  n++
  const body = e.body
  const tm = body.match(/types: (\[[^\]]*\])/); if (!tm) { issues.missing.push(p.key + " (sans types)"); continue }
  const types = JSON.parse(tm[1])
  const mine = p.t.map((t: number) => typeName.get(t))
  if (JSON.stringify(types) !== JSON.stringify(mine)) issues.types.push(`${p.key}: ${mine} ≠ SD ${types}`)
  const bs = body.match(/baseStats: \{ hp: (\d+), atk: (\d+), def: (\d+), spa: (\d+), spd: (\d+), spe: (\d+) \}/)!.slice(1).map(Number)
  if (bs.join() !== p.s.join()) issues.stats.push(`${p.key}: ${p.s} ≠ SD ${bs}`)
  const ab = body.match(/abilities: \{([^}]*)\}/)![1]
  const sd = [...ab.matchAll(/(\w+): "([^"]+)"/g)].map((m) => `${m[1] === 'H' ? 'H:' : ''}${m[2]}`).sort()
  const me = (p.a ?? []).map((x: number[]) => `${x[1] ? 'H:' : ''}${abName.get(x[0])}`).sort()
  if (sd.join('|') !== me.join('|')) issues.abilities.push(`${p.key}: [${me.join(', ')}] ≠ SD [${sd.join(', ')}]`)
  const hm = Number(body.match(/heightm: ([\d.]+)/)?.[1]), wk = Number(body.match(/weightkg: ([\d.]+)/)?.[1])
  if (p.w !== null && (Math.round(hm * 10) !== p.h || Math.round(wk * 10) !== p.w)) issues.size.push(`${p.key}: ${p.h / 10} m ${p.w / 10} kg ≠ SD ${hm} m ${wk} kg`)
}
console.log('comparés', n)
for (const [k, v] of Object.entries(issues)) { console.log(`## ${k} (${v.length})`); console.log(v.slice(0, 60).join('\n')) }
