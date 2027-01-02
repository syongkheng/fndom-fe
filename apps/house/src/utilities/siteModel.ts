import type { SitePoint, UnitStack } from '@/interfaces/RailGreen.model'
import type { SunPosition } from '@/utilities/sun'

/**
 * Shapes of the site model, free of the 3D engine. The scene's axes are x east, y up and z south, so the
 * data's (x, y) sits on the ground at (x, z) and north is -z.
 */
export const FLOOR_HEIGHT = 2.8

const RAD = Math.PI / 180

export interface StackBox {
  /** centre of the box */
  position: [number, number, number]
  /** frontage (along the window side), height, depth */
  size: [number, number, number]
  /** turn about the up axis that points the box's front (its -z face) where the windows face */
  rotationY: number
  floors: number
}

export function stackBox(stack: UnitStack, [frontage, depth]: [number, number]): StackBox {
  const floors = stack.floorTo - stack.floorFrom + 1
  const height = floors * FLOOR_HEIGHT
  return {
    position: [stack.x, (stack.floorFrom - 1) * FLOOR_HEIGHT + height / 2, stack.y],
    size: [frontage, height, depth],
    rotationY: -stack.facing * RAD,
    floors,
  }
}

/** Unit vector from the ground towards the sun. */
export function sunDirection({ altitude, azimuth }: SunPosition): [number, number, number] {
  const flat = Math.cos(altitude * RAD)
  return [
    flat * Math.sin(azimuth * RAD),
    Math.sin(altitude * RAD),
    -flat * Math.cos(azimuth * RAD),
  ]
}

/** The compass bearing the camera looks along, from its orbit angle (three's azimuthal angle, radians). */
export const headingOfOrbit = (azimuthal: number) => (((-azimuthal / RAD) % 360) + 360) % 360

/**
 * A road: the corners of a strip of the given width along a line, as (left, right) pairs in order. Bends
 * are mitred, so the strip keeps its width round them.
 */
export function ribbon(line: SitePoint[], width: number): [SitePoint, SitePoint][] {
  const normal = (a: SitePoint, b: SitePoint): SitePoint => {
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return [-(b[1] - a[1]) / length, (b[0] - a[0]) / length]
  }
  return line.map((point, i) => {
    const before = i > 0 ? normal(line[i - 1], point) : normal(point, line[i + 1])
    const after = i < line.length - 1 ? normal(point, line[i + 1]) : before
    const sum: SitePoint = [before[0] + after[0], before[1] + after[1]]
    // |sum| is 2·cos(half the bend): scaling by 2/|sum|² puts the corner where the two edges meet
    const scale = width / Math.max(0.5, sum[0] ** 2 + sum[1] ** 2)
    const offset: SitePoint = [sum[0] * scale, sum[1] * scale]
    return [
      [point[0] + offset[0], point[1] + offset[1]],
      [point[0] - offset[0], point[1] - offset[1]],
    ]
  })
}

export const average = (points: SitePoint[]): SitePoint => [
  points.reduce((sum, p) => sum + p[0], 0) / points.length,
  points.reduce((sum, p) => sum + p[1], 0) / points.length,
]
