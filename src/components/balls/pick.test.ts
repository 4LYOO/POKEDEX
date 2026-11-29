import { describe, expect, it } from 'vitest'
import { pickBall, resetBallPicker } from './pick'
import { BALL_KINDS } from './catalog'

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

  it('utilise toutes les Balls', () => {
    resetBallPicker()
    const seen = new Set(Array.from({ length: 2000 }, () => pickBall()))
    expect(seen.size).toBe(BALL_KINDS.length)
  })
})
