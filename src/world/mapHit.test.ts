import { describe, expect, it } from 'vitest'
import { hitZone, zoneContains, type Zone } from './mapHit'

const route: Zone = { id: 'route', box: [0.1, 0.1, 0.6, 0.1] }
const city: Zone = { id: 'ville', box: [0.3, 0.08, 0.1, 0.14] }
const tri: Zone = { id: 'tri', box: [0.5, 0.5, 0.4, 0.4], poly: [0.5, 0.5, 0.9, 0.5, 0.5, 0.9] }
const round: Zone = { id: 'rond', box: [0, 0.6, 0.2, 0.2], round: true }

describe('zones de carte', () => {
  it('teste la forme réelle (polygone, ellipse)', () => {
    expect(zoneContains(tri, 0.55, 0.55)).toBe(true)
    expect(zoneContains(tri, 0.85, 0.85)).toBe(false) // dans la boîte, hors du triangle
    expect(zoneContains(round, 0.1, 0.7)).toBe(true)
    expect(zoneContains(round, 0.01, 0.61)).toBe(false)
  })
  it('choisit la plus petite zone qui contient le point (ville sur une route)', () => {
    expect(hitZone([route, city], 0.35, 0.15, 400, 400)?.id).toBe('ville')
    expect(hitZone([route, city], 0.6, 0.15, 400, 400)?.id).toBe('route')
  })
  it('sinon la zone la plus proche, à portée du doigt seulement', () => {
    expect(hitZone([route, city], 0.6, 0.23, 400, 400)?.id).toBe('route') // 12 px sous la route
    expect(hitZone([route, city], 0.6, 0.4, 400, 400)).toBeNull()
  })
  it('repères : le plus proche du centre', () => {
    const a: Zone = { id: 'a', box: [0.49, 0.49, 0.02, 0.02] }
    const b: Zone = { id: 'b', box: [0.53, 0.49, 0.02, 0.02] }
    expect(hitZone([a, b], 0.525, 0.5, 400, 400, true)?.id).toBe('b')
  })
})
