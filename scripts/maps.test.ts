import { describe, expect, it } from 'vitest'
import { diffMask, median, parseImageName, zoneOf } from './build-maps'

describe('Cartes des jeux', () => {
  it('nom des images de localisation', () => {
    expect(parseImageName('Localisation_Route_10_(Kanto)_RBJ.png')).toEqual({ place: 'Route 10 (Kanto)', code: 'RBJ', animated: false })
    expect(parseImageName('Localisation_Route_102.gif')).toEqual({ place: 'Route 102', code: null, animated: false })
    expect(parseImageName('Localisation_Route_10_(Kanto)_animé_LGPE.png').animated).toBe(true)
  })
  it('médiane, différence et zone du lieu surligné', () => {
    const w = 20
    const h = 10
    const plain = () => new Uint8Array(w * h * 3).fill(100)
    const lit = (x: number, y: number) => {
      const img = plain()
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) img.fill(250, ((y + dy) * w + x + dx) * 3, ((y + dy) * w + x + dx) * 3 + 3)
      return img
    }
    const images = [lit(0, 0), lit(14, 6), lit(2, 1), plain()]
    const base = median(images)
    expect([...base].every((v) => v === 100)).toBe(true)
    const noisy = new Uint8Array(w * h)
    expect(zoneOf(diffMask([images[1]], base, w, h), noisy, w, h)).toEqual([14, 6, 2, 2])
  })
})
