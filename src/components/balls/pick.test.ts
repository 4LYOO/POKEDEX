import { describe, expect, it } from 'vitest'
import { pickBall, resetBallPicker } from './pick'

describe('pickBall', () => {
  it('ne renvoie jamais deux fois de suite la même Ball', () => {
    resetBallPicker()
    let prev = pickBall()
    for (let i = 0; i < 500; i++) {
      const next = pickBall()
      expect(next).not.toBe(prev)
      prev = next
    }
  })

  it('utilise les quatre Balls', () => {
    resetBallPicker()
    const seen = new Set(Array.from({ length: 200 }, () => pickBall()))
    expect(seen.size).toBe(4)
  })
})
