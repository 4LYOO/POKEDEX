import { BALL_KINDS, type BallKind } from './catalog'

let last: BallKind | null = null

/** Choisit une Ball au hasard, jamais deux fois de suite la même. */
export function pickBall(random: () => number = Math.random): BallKind {
  const pool = last ? BALL_KINDS.filter((k) => k !== last) : BALL_KINDS
  const kind = pool[Math.floor(random() * pool.length)]
  last = kind
  return kind
}

export function resetBallPicker() {
  last = null
}
