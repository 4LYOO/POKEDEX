/** Zone d'une carte de jeu, en fractions de l'image : boîte [x, y, l, h], polygone (x, y…) ou ellipse inscrite. */
export type Zone = { id: string; box: number[]; poly?: number[]; round?: true; link?: string }

/** Le point (fractions de la carte) est-il dans la forme de la zone ? */
export function zoneContains(z: Zone, x: number, y: number) {
  const [bx, by, bw, bh] = z.box
  if (x < bx || y < by || x > bx + bw || y > by + bh) return false
  if (z.round) {
    const dx = (x - bx - bw / 2) / (bw / 2)
    const dy = (y - by - bh / 2) / (bh / 2)
    return dx * dx + dy * dy <= 1
  }
  if (!z.poly) return true
  let inside = false
  const p = z.poly
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [xi, yi, xj, yj] = [p[i], p[i + 1], p[j], p[j + 1]]
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside
  }
  return inside
}

/**
 * Zone touchée : la plus petite forme qui contient le point ; sinon la plus proche à moins de `reach` pixels
 * d'écran (bord de la zone, ou centre d'un repère). `sx`, `sy` : taille de la carte à l'écran en pixels.
 */
export function hitZone(zones: Zone[], x: number, y: number, sx: number, sy: number, pins = false, reach = 22): Zone | null {
  if (!pins) {
    const inside = zones.filter((z) => zoneContains(z, x, y)).sort((a, b) => a.box[2] * a.box[3] - b.box[2] * b.box[3])
    if (inside.length) return inside[0]
  }
  let best: Zone | null = null
  let bestD = reach
  for (const z of zones) {
    const [bx, by, bw, bh] = z.box
    const dx = pins ? (x - bx - bw / 2) * sx : Math.max(bx - x, 0, x - bx - bw) * sx
    const dy = pins ? (y - by - bh / 2) * sy : Math.max(by - y, 0, y - by - bh) * sy
    const d = Math.hypot(dx, dy)
    if (d < bestD) {
      bestD = d
      best = z
    }
  }
  return best
}
