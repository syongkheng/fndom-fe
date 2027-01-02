import type { Point } from '@/constants/houseplan/floorplan'

/**
 * Compass bearings are degrees clockwise from north. The flat "faces" the side with the living room
 * windows, which is the top of the plan (-y); a mirrored flat is the plan flipped left to right.
 */
export const DIRECTIONS = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'] as const
export type Direction = (typeof DIRECTIONS)[number]

export const normalizeBearing = (degrees: number) => ((degrees % 360) + 360) % 360

/** The nearest of the eight directions (a bearing right on an edge goes clockwise). */
export const directionOf = (bearing: number): Direction =>
  DIRECTIONS[Math.floor(normalizeBearing(bearing + 22.5) / 45)]

export const bearingOf = (direction: Direction) => DIRECTIONS.indexOf(direction) * 45

/** Unit vector on the plan (x right, y down) pointing towards a compass bearing. */
export function planDirection(bearing: number, facing: number, mirrored: boolean): Point {
  const a = ((bearing - facing) * Math.PI) / 180
  return [(mirrored ? -1 : 1) * Math.sin(a), -Math.cos(a)]
}

/** The compass bearing of a direction on the plan. */
export function bearingOfPlan([dx, dy]: Point, facing: number, mirrored: boolean): number {
  const turn = (Math.atan2(mirrored ? -dx : dx, -dy) * 180) / Math.PI
  return normalizeBearing(facing + turn)
}
