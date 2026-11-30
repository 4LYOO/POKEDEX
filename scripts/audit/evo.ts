import { readFileSync } from 'node:fs'
import { entries } from '../showdown.ts'
const core = JSON.parse(readFileSync('public/data/core.json', 'utf8'))
const items = JSON.parse(readFileSync('public/data/items.json', 'utf8')) as any[]
const itemName = new Map(items.map((i) => [i.id, i.n.en]))
const dex = new Map(entries(readFileSync('.cache/showdown/data/pokedex.ts', 'utf8')).map((e) => [e.id, e.fields]))
const id = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const out: string[] = []
let n = 0
for (const [to, conds] of Object.entries(core.evolutions) as [string, any[]][]) {
  const sp = core.species.find((s: any) => String(s.id) === to)
  const f = dex.get(id(sp.key)) as any
  if (!f || !f.prevo) continue
  n++
  const latest = conds.filter((c) => !c.fromForm || true)
  const lvls = latest.filter((c) => c.lvl).map((c) => c.lvl)
  const its = latest.filter((c) => c.item).map((c) => itemName.get(c.item))
  if (f.evoLevel && !lvls.includes(f.evoLevel)) out.push(`${sp.n.fr} (${sp.key}) : niveau ${lvls.join('/') || '—'} ≠ SD ${f.evoLevel} ${JSON.stringify(conds)}`)
  if (f.evoItem && !its.includes(f.evoItem)) out.push(`${sp.n.fr} (${sp.key}) : objet ${its.join('/') || '—'} ≠ SD ${f.evoItem}`)
  if (f.evoType === 'trade' && !latest.some((c) => c.trig === 2)) out.push(`${sp.n.fr} : échange absent ${JSON.stringify(conds)}`)
}
console.log('évolutions comparées', n, 'écarts', out.length)
console.log(out.join('\n'))
