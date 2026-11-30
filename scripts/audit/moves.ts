import { readFileSync } from 'node:fs'
import { entries } from '../showdown.ts'
const moves = JSON.parse(readFileSync('public/data/moves.json', 'utf8'))
const core = JSON.parse(readFileSync('public/data/core.json', 'utf8'))
const typeName = new Map(core.types.map((t: any) => [t.id, t.n.en]))
const sd = new Map(entries(readFileSync('.cache/showdown/data/moves.ts', 'utf8')).map((e) => [e.id, e]))
const id = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
const CAT = { 1: 'Status', 2: 'Physical', 3: 'Special' } as any
const out: string[] = []
let n = 0, missing: string[] = []
for (const m of moves) {
  if (m.key.endsWith('--special')) continue // capacités Z spéciales : même entrée que la physique chez Showdown
  const e = sd.get(id(m.key)) ?? sd.get(id(m.n.en))
  if (!e) { missing.push(m.key); continue }
  const f = e.fields
  if (/CAP|Custom|LGPE/.test(String(f.isNonstandard ?? '')) && f.isNonstandard !== 'Past') continue
  n++
  const diffs: string[] = []
  if (f.type !== typeName.get(m.t)) diffs.push(`type ${typeName.get(m.t)}≠${f.type}`)
  if (f.category !== CAT[m.c]) diffs.push(`cat ${CAT[m.c]}≠${f.category}`)
  const bp = Number(f.basePower ?? 0)
  if ((m.p ?? 0) !== bp && !(bp === 1 && !m.p)) diffs.push(`puissance ${m.p ?? '—'}≠${bp}`)
  const acc = f.accuracy === true ? null : Number(f.accuracy)
  if ((m.a ?? null) !== acc) diffs.push(`précision ${m.a ?? '—'}≠${acc ?? '—'}`)
  if (m.pp !== Number(f.pp)) diffs.push(`PP ${m.pp}≠${f.pp}`)
  if (diffs.length) out.push(`${m.key} (${m.n.fr}) : ${diffs.join(', ')}`)
}
console.log(`comparées ${n}, écarts ${out.length}, absentes de SD ${missing.length}`)
console.log(out.join('\n'))
console.log('absentes :', missing.join(' '))
