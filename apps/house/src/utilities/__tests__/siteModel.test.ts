import { describe, expect, it } from 'vitest'
import { railGreen } from '@/constants/railgreen/data'
import { FLAT_FACTS, WAITING_MONTHS } from '@/constants/railgreen/facts'
import type { SitePoint, UnitStack } from '@/interfaces/RailGreen.model'
import { FLAT_TYPES } from '../railGreen'
import {
  average,
  FLOOR_HEIGHT,
  headingOfOrbit,
  ribbon,
  stackBox,
  sunDirection,
} from '../siteModel'

const stack: UnitStack = { unit: '1', type: '4r', floorFrom: 2, floorTo: 11, x: 30, y: 40, facing: 90 }

/** Where the box's front (its -z face) points once turned, as a compass bearing. */
function frontBearing(rotationY: number) {
  // turning (0, 0, -1) about the up axis
  const x = -Math.sin(rotationY)
  const z = -Math.cos(rotationY)
  return (((Math.atan2(x, -z) * 180) / Math.PI) % 360 + 360) % 360
}

describe('stackBox', () => {
  it('stands on the floor below its lowest flat and reaches the top storey', () => {
    const box = stackBox(stack, [10, 8])
    expect(box.floors).toBe(10)
    expect(box.size[0]).toBe(10)
    expect(box.size[1]).toBeCloseTo(10 * FLOOR_HEIGHT)
    expect(box.size[2]).toBe(8)
    expect(box.position[0]).toBe(30)
    expect(box.position[2]).toBe(40)
    expect(box.position[1] - box.size[1] / 2).toBeCloseTo(FLOOR_HEIGHT)
    expect(box.position[1] + box.size[1] / 2).toBeCloseTo(11 * FLOOR_HEIGHT)
  })

  it.each([0, 45, 90, 180, 207, 334])('turns the windows to face %i°', (facing) => {
    expect(frontBearing(stackBox({ ...stack, facing }, [10, 8]).rotationY)).toBeCloseTo(facing)
  })
})

describe('sunDirection', () => {
  it('points east in the morning, north being -z', () => {
    const [x, y, z] = sunDirection({ altitude: 30, azimuth: 90 })
    expect(x).toBeCloseTo(Math.cos(Math.PI / 6))
    expect(y).toBeCloseTo(0.5)
    expect(z).toBeCloseTo(0)
  })

  it('points south at +z', () => {
    expect(sunDirection({ altitude: 0, azimuth: 180 })[2]).toBeCloseTo(1)
  })
})

describe('headingOfOrbit', () => {
  it.each([
    [0, 0], // camera south of its target: looking north
    [-Math.PI / 2, 90], // camera west: looking east
    [Math.PI, 180],
    [Math.PI / 2, 270],
  ])('orbit angle %f looks along %i°', (angle, heading) => {
    expect(headingOfOrbit(angle)).toBeCloseTo(heading)
  })
})

describe('ribbon', () => {
  const across = ([left, right]: [SitePoint, SitePoint]) =>
    Math.hypot(left[0] - right[0], left[1] - right[1])

  it('is as wide as asked along a straight road', () => {
    const pairs = ribbon(
      [
        [0, 0],
        [10, 0],
        [20, 0],
      ],
      4,
    )
    expect(pairs).toHaveLength(3)
    for (const pair of pairs) expect(across(pair)).toBeCloseTo(4)
    expect(average(pairs[1])).toEqual([10, 0])
  })

  it('keeps its width round a bend', () => {
    const [, corner] = ribbon(
      [
        [0, 0],
        [10, 0],
        [10, 10],
      ],
      4,
    )
    // the corner of two 4 m wide arms meeting at a right angle is 4·√2 across
    expect(across(corner)).toBeCloseTo(4 * Math.SQRT2)
  })
})

describe('HDB’s figures', () => {
  it('has an area, a price range and its own colour for every flat type', () => {
    for (const type of FLAT_TYPES) {
      const { area, price } = FLAT_FACTS[type]
      expect(area[0], type).toBeLessThanOrEqual(area[1])
      expect(price[0], type).toBeLessThan(price[1])
    }
    expect(new Set(FLAT_TYPES.map((type) => FLAT_FACTS[type].colour)).size).toBe(FLAT_TYPES.length)
  })

  it('has a waiting time for both phases', () => {
    for (const block of railGreen.blocks) expect(WAITING_MONTHS[block.phase]).toBeGreaterThan(0)
  })
})
