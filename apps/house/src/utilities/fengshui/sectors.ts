import type { FloorPlan, Point } from '@/constants/houseplan/floorplan'
import { bearingOfPlan, DIRECTIONS, directionOf, planDirection, type Direction } from '@/utilities/compass'
import { centroid, clipPolygon } from '@/utilities/polygon'

/** Well past any corner of a flat, so a wedge is only ever cut short by the walls. */
const REACH = 40

export interface Sector {
  direction: Direction
  /** the part of the floor in that direction from the centre (empty for none) */
  polygon: Point[]
}

/** The floor cut into the eight directions, measured from its centre of area. */
export function floorSectors(outline: Point[], facing: number, mirrored: boolean): Sector[] {
  const [cx, cy] = centroid(outline)
  const towards = (bearing: number): Point => {
    const [dx, dy] = planDirection(bearing, facing, mirrored)
    return [cx + dx * REACH, cy + dy * REACH]
  }
  return DIRECTIONS.map((direction, i) => ({
    direction,
    polygon: clipPolygon(outline, [[cx, cy], towards(i * 45 - 22.5), towards(i * 45 + 22.5)]),
  }))
}

/** The direction of a plan point from the centre of the floor. */
export function sectorOf(point: Point, outline: Point[], facing: number, mirrored: boolean) {
  const [cx, cy] = centroid(outline)
  return directionOf(bearingOfPlan([point[0] - cx, point[1] - cy], facing, mirrored))
}

/** The places practitioners ask about, and where each is on the plan. */
export function keyPlaces(plan: FloorPlan): { nameKey: string; at: Point }[] {
  const room = (id: number) => plan.rooms.find((r) => r.id === id)!
  const { x1, y1, x2, y2 } = plan.mainDoor
  return [
    { nameKey: 'house.fengshui.mainDoor', at: [(x1 + x2) / 2, (y1 + y2) / 2] },
    ...[1, 5, 9, 2, 3, 4].map((id) => ({ nameKey: room(id).nameKey, at: room(id).pos })),
  ]
}
