import type { MatchRow } from '../db/db'

export type WinLine<K> = { key: K; wins: number; total: number }

function tally<K>(rows: MatchRow[], keys: (m: MatchRow) => K[]): WinLine<K>[] {
  const map = new Map<K, WinLine<K>>()
  for (const m of rows)
    for (const k of new Set(keys(m))) {
      const line = map.get(k) ?? { key: k, wins: 0, total: 0 }
      line.total++
      if (m.result === 'win') line.wins++
      map.set(k, line)
    }
  return [...map.values()].sort((a, b) => b.total - a.total || b.wins / b.total - a.wins / a.total)
}

/** Statistiques personnelles calculées à partir du journal (combats du plus récent au plus ancien). */
export function matchStats(matches: MatchRow[]) {
  const wins = matches.filter((m) => m.result === 'win').length
  const first = matches[0]?.result ?? 'win'
  let count = 0
  for (const m of matches) {
    if (m.result !== first) break
    count++
  }
  return {
    wins,
    losses: matches.length - wins,
    winRate: matches.length ? wins / matches.length : 0,
    streak: { result: first, count },
    byTeam: tally(matches, (m) => (m.teamId ? [m.teamId] : [])),
    byBrought: tally(matches, (m) => m.brought),
    byOpponent: tally(matches, (m) => m.opponents),
  }
}
