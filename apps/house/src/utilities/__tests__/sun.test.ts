import { describe, expect, it } from 'vitest'
import { hdb5Room } from '@/constants/houseplan/floorplan'
import { sunPatches, sunPosition, windowsInSun } from '@/utilities/sun'

const { windows, daylight, wallThickness } = hdb5Room
const patches = (month: number, hour: number, facing: number, mirrored = false) =>
  sunPatches(windows, daylight, sunPosition(month, hour), facing, mirrored, wallThickness)
const litRooms = (...args: Parameters<typeof patches>) => [
  ...new Set(patches(...args).map((p) => p.window.room)),
]
const sideLit = (...args: Parameters<typeof patches>) =>
  patches(...args).some((p) => p.window.x1 === 15.1)

describe('the sun over Singapore', () => {
  it('is all but overhead at noon in March', () => {
    expect(sunPosition(3, 13.2).altitude).toBeGreaterThan(87)
  })

  it('is to the north at noon in June and to the south in December', () => {
    const june = sunPosition(6, 13.1)
    expect(june.altitude).toBeCloseTo(67.9, 0)
    expect(Math.min(june.azimuth, 360 - june.azimuth)).toBeLessThan(2)
    const december = sunPosition(12, 13.04)
    expect(december.altitude).toBeCloseTo(65.2, 0)
    expect(Math.abs(december.azimuth - 180)).toBeLessThan(2)
  })

  it('rises in the east and is down at night', () => {
    const morning = sunPosition(3, 9)
    expect(Math.abs(morning.azimuth - 90)).toBeLessThan(3)
    expect(morning.altitude).toBeCloseTo(27, 0)
    expect(sunPosition(3, 5).altitude).toBeLessThan(0)
    expect(sunPosition(3, 21).altitude).toBeLessThan(0)
  })
})

describe('sunlight through the windows', () => {
  it('comes in at the top windows of a flat facing east, in the morning only', () => {
    expect(litRooms(3, 9, 90)).toEqual([1, 2, 3, 4, 5])
    expect(litRooms(3, 17, 90)).toEqual([])
  })

  it('reaches the side window from the other side in the mirror image', () => {
    // facing east, the plan's right-hand wall looks south; mirrored, it looks north
    expect(sideLit(12, 10, 90)).toBe(true)
    expect(sideLit(12, 10, 90, true)).toBe(false)
    expect(sideLit(6, 10, 90, true)).toBe(true)
  })

  it('is on a window even where its light only reaches a wall', () => {
    // facing north at 8 in March, the low eastern sun looks straight into the side window
    const on = windowsInSun(windows, sunPosition(3, 8), 0, false)
    expect(on.map((w) => w.x1)).toEqual([15.1])
    expect(patches(3, 8, 0)).toEqual([])
  })

  it('does not count a sun that only grazes a window', () => {
    // 3° off the line of the top windows' wall, then 10°
    const on = (facing: number) => windowsInSun(windows, sunPosition(3, 8), facing, false).length
    expect(on(3)).toBe(1)
    expect(on(10)).toBe(windows.length)
  })

  it('gives nothing at night', () => {
    expect(patches(3, 22, 90)).toEqual([])
  })

  it('stays on the floor of the window’s own room, clear of the wall', () => {
    const bedroom = patches(3, 9, 90).find((p) => p.window.room === 3)!
    for (const [x, y] of bedroom.polygons.flat()) {
      expect(x).toBeGreaterThanOrEqual(5.8 - 1e-6)
      expect(x).toBeLessThanOrEqual(8.8 + 1e-6)
      expect(y).toBeGreaterThanOrEqual(wallThickness / 2 - 1e-6)
      expect(y).toBeLessThanOrEqual(3.35 + 1e-6)
    }
  })

  it('reaches further in when the sun is low', () => {
    const depth = (hour: number) =>
      Math.max(...patches(3, hour, 90).flatMap((p) => p.polygons.flat().map(([, y]) => y)))
    expect(depth(8.5)).toBeGreaterThan(depth(11.5))
  })
})
