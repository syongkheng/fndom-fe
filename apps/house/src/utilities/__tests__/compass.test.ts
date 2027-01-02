import { describe, expect, it } from 'vitest'
import {
  bearingOf,
  bearingOfPlan,
  DIRECTIONS,
  directionOf,
  planDirection,
} from '@/utilities/compass'

describe('compass on the plan', () => {
  it('names the nearest of the eight directions', () => {
    expect([0, 22, 23, 180, 337, 338, 360, -45].map(directionOf)).toEqual([
      'n',
      'n',
      'ne',
      's',
      'nw',
      'n',
      'n',
      'nw',
    ])
    for (const d of DIRECTIONS) expect(directionOf(bearingOf(d))).toBe(d)
  })

  it('puts the faced direction at the top of the plan', () => {
    const [x, y] = planDirection(135, 135, false)
    expect(x).toBeCloseTo(0)
    expect(y).toBeCloseTo(-1)
  })

  it('has east on the right when facing north, and on the left in the mirror image', () => {
    expect(planDirection(90, 0, false)[0]).toBeCloseTo(1)
    expect(planDirection(90, 0, true)[0]).toBeCloseTo(-1)
  })

  it('reads a plan direction back as the same bearing', () => {
    for (const mirrored of [false, true]) {
      for (const bearing of [0, 12, 90, 200, 333]) {
        const back = bearingOfPlan(planDirection(bearing, 47, mirrored), 47, mirrored)
        expect(back).toBeCloseTo(bearing)
      }
    }
  })
})
