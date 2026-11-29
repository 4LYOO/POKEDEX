import { normalize } from './text'

/** Distance d'édition (Damerau simplifiée : transposition comprise), bornée pour la rapidité. */
export function distance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1
  const prev2 = new Array(b.length + 1).fill(0)
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    let rowMin = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost)
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 1)
      cur.push(v)
      rowMin = Math.min(rowMin, v)
    }
    if (rowMin > max) return max + 1
    prev2.splice(0, prev2.length, ...prev)
    prev = cur
  }
  return prev[b.length]
}

/** Tolérance aux fautes selon la longueur saisie. */
export const tolerance = (q: string) => (q.length >= 7 ? 2 : q.length >= 4 ? 1 : 0)

/**
 * Vrai si l'un des textes normalisés correspond à la requête :
 * exact (sous-chaîne) ou, si `fuzzy`, avec une faute légère sur un début de mot.
 */
export function textMatches(haystacks: string[], q: string, fuzzy: boolean): boolean {
  if (haystacks.some((h) => h.includes(q))) return true
  if (!fuzzy) return false
  const max = tolerance(q)
  if (!max) return false
  for (const h of haystacks) {
    for (const word of [h, ...h.split(' ')]) {
      // Compare au début du mot de même longueur (frappe en cours) et au mot entier
      if (distance(q, word.slice(0, q.length), max) <= max) return true
      if (distance(q, word, max) <= max) return true
    }
  }
  return false
}

export { normalize }
