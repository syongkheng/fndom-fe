import type { PlanDoor, PlanWindow, Point, Wall } from '@/constants/houseplan/floorplan'
import type { PlacedItem } from '@/constants/houseplan/furniture'
import { itemPolygon } from '@/utilities/houseGeometry'

/**
 * Feng shui rules of thumb that the plan can really answer: what lies straight ahead of, or behind, a door
 * or a piece of furniture. Each is a few rays over the plan, blocked by walls and tall furniture.
 */
export type CheckId =
  | 'headWindow'
  | 'footDoor'
  | 'toiletBed'
  | 'toiletMain'
  | 'mainWindow'
  | 'sofaBack'
  | 'deskBack'

export interface Finding {
  id: CheckId
  status: 'ok' | 'flag' | 'na'
  /** the pieces at fault (none for checks about the flat itself) */
  uids: string[]
  /** what exactly is behind, where a check has more than one way to fail */
  behind?: 'window' | 'door' | 'open'
}

export interface LayoutInput {
  items: PlacedItem[]
  walls: Wall[]
  /** the windows as they are now (see utilities/windows) */
  windows: PlanWindow[]
  mainDoor: PlanDoor
  toiletDoors: PlanDoor[]
  wallThickness: number
}

const BEDS = new Set(['king', 'queen', 'ssingle', 'single'])
const SOFAS = new Set(['sofa3', 'sofaL'])
const DESKS = new Set(['desk'])
/** Furniture at least this tall blocks the line of sight. */
const SCREEN_H = 1.5
/** How far behind a headboard or sofa still counts as "against" it. */
const AGAINST = 0.35
const ACROSS_A_BED = [0.1, 0.3, 0.5, 0.7, 0.9]

type Kind = 'wall' | 'window' | 'door' | 'screen' | 'target'
interface Segment {
  a: Point
  b: Point
  kind: Kind
  uid?: string
}

const add = (p: Point, d: Point, k: number): Point => [p[0] + d[0] * k, p[1] + d[1] * k]
const between = (a: Point, b: Point, f: number): Point => [
  a[0] + (b[0] - a[0]) * f,
  a[1] + (b[1] - a[1]) * f,
]

/** Distance along the ray to a segment, or null if the ray misses it. */
export function rayDistance(from: Point, dir: Point, a: Point, b: Point): number | null {
  const ex = b[0] - a[0]
  const ey = b[1] - a[1]
  const denom = dir[0] * ey - dir[1] * ex
  if (Math.abs(denom) < 1e-9) return null // along the ray
  const ax = a[0] - from[0]
  const ay = a[1] - from[1]
  const t = (ax * ey - ay * ex) / denom
  const s = (ax * dir[1] - ay * dir[0]) / denom
  return t >= 0 && s >= -1e-9 && s <= 1 + 1e-9 ? t : null
}

/** Everything the ray meets first (a window lies on its wall, so both are met together). */
function firstHit(from: Point, dir: Point, segments: Segment[], reach: number): Segment[] {
  let best = reach
  let hits: Segment[] = []
  for (const segment of segments) {
    const t = rayDistance(from, dir, segment.a, segment.b)
    if (t === null || t > best + 0.01) continue
    if (t < best - 0.01) hits = []
    best = Math.min(best, t)
    hits.push(segment)
  }
  return hits
}

const segmentsOf = (polygon: Point[], kind: Kind, uid: string): Segment[] =>
  polygon.map((a, i) => ({ a, b: polygon[(i + 1) % polygon.length], kind, uid }))

const lineOf = (s: PlanDoor | PlanWindow | Wall, kind: Kind): Segment => ({
  a: [s.x1, s.y1],
  b: [s.x2, s.y2],
  kind,
})

/** Which way a piece's front points: south at 0, turning clockwise with it (its back is the other way). */
export function frontOf(item: PlacedItem): Point {
  const a = (item.rot * Math.PI) / 180
  return [-Math.sin(a), Math.cos(a)]
}

/** Points along the front or back edge of a piece, `inset` metres inside it. */
function edge(item: PlacedItem, side: 'front' | 'back', fractions: number[], inset: number) {
  const front = frontOf(item)
  const across: Point = [front[1], -front[0]]
  const out: Point = side === 'front' ? front : [-front[0], -front[1]]
  const middle = add([item.x, item.y], out, item.d / 2 - inset)
  return { out, points: fractions.map((f) => add(middle, across, (f - 0.5) * item.w)) }
}

const doorPoints = (door: PlanDoor, thickness: number) =>
  ACROSS_A_BED.map((f) =>
    add(between([door.x1, door.y1], [door.x2, door.y2], f), door.faces, thickness / 2 + 0.01),
  )

export function layoutChecks(input: LayoutInput): Finding[] {
  const { items, walls, windows, mainDoor, toiletDoors, wallThickness } = input
  const solid = walls.filter((w) => w.kind === 'wall').map((w) => lineOf(w, 'wall'))
  const doors = walls.filter((w) => w.kind === 'door').map((w) => lineOf(w, 'door'))
  const glass = windows.map((w) => lineOf(w, 'window'))
  const screens = items
    .filter((i) => i.h >= SCREEN_H)
    .flatMap((i) => segmentsOf(itemPolygon(i), 'screen', i.uid))
  const behindReach = 0.1 + AGAINST + wallThickness / 2

  const beds = items.filter((i) => BEDS.has(i.catalogId))
  const sofas = items.filter((i) => SOFAS.has(i.catalogId))
  const desks = items.filter((i) => DESKS.has(i.catalogId))

  /** A finding over a kind of furniture: 'na' without any, else the pieces `test` objects to. */
  function each(
    id: CheckId,
    pieces: PlacedItem[],
    test: (item: PlacedItem) => Finding['behind'] | boolean,
  ): Finding {
    if (!pieces.length) return { id, status: 'na', uids: [] }
    const failed = pieces
      .map((item) => ({ item, result: test(item) }))
      .filter(({ result }) => result !== false && result !== undefined)
    const behind = failed.map((f) => f.result).find((r) => typeof r === 'string')
    return {
      id,
      status: failed.length ? 'flag' : 'ok',
      uids: failed.map((f) => f.item.uid),
      ...(behind ? { behind: behind as Finding['behind'] } : {}),
    }
  }

  const headWindow = each('headWindow', beds, (bed) => {
    const { out, points } = edge(bed, 'back', ACROSS_A_BED, 0.1)
    return points.some((p) => firstHit(p, out, glass, behindReach).length > 0)
  })

  const footDoor = each('footDoor', beds, (bed) => {
    const { out, points } = edge(bed, 'front', ACROSS_A_BED, 0.05)
    const blockers = [...solid, ...doors, ...screens.filter((s) => s.uid !== bed.uid)]
    return points.some((p) => firstHit(p, out, blockers, 4.5).some((s) => s.kind === 'door'))
  })

  // the beds the toilet doors look at, straight out of each bathroom
  const seenBeds = new Set<string>()
  const bedSides = beds.flatMap((b) => segmentsOf(itemPolygon(b), 'target', b.uid))
  let toiletSeesMain = false
  for (const door of toiletDoors) {
    for (const p of doorPoints(door, wallThickness)) {
      for (const s of firstHit(p, door.faces, [...solid, ...screens, ...bedSides], 8)) {
        if (s.kind === 'target' && s.uid) seenBeds.add(s.uid)
      }
      const entrance = firstHit(
        p,
        door.faces,
        [...solid, ...screens, lineOf(mainDoor, 'target')],
        12,
      )
      toiletSeesMain ||= entrance.some((s) => s.kind === 'target')
    }
  }
  let mainSeesWindow = false
  const toiletLines = toiletDoors.map((d) => lineOf(d, 'target'))
  for (const p of doorPoints(mainDoor, wallThickness)) {
    const ahead = firstHit(p, mainDoor.faces, [...solid, ...screens, ...glass], 15)
    mainSeesWindow ||= ahead.some((s) => s.kind === 'window')
    toiletSeesMain ||= firstHit(p, mainDoor.faces, [...solid, ...screens, ...toiletLines], 12).some(
      (s) => s.kind === 'target',
    )
  }

  const toiletBed = each('toiletBed', beds, (bed) => seenBeds.has(bed.uid))
  const flatCheck = (id: CheckId, bad: boolean): Finding => ({
    id,
    status: bad ? 'flag' : 'ok',
    uids: [],
  })

  const sofaBack = each('sofaBack', sofas, (sofa) => {
    const { out, points } = edge(sofa, 'back', ACROSS_A_BED, 0.1)
    const hits = points.map((p) => firstHit(p, out, [...solid, ...glass], behindReach))
    if (hits.some((h) => h.some((s) => s.kind === 'window'))) return 'window'
    // most of the back should have wall behind it
    return hits.filter((h) => h.length).length < 3 ? 'open' : false
  })

  const deskBack = each('deskBack', desks, (desk) => {
    // the sitter is in front of the desk, facing it: their back is further out the same way
    const { out, points } = edge(desk, 'front', [0.3, 0.5, 0.7], 0.05)
    const blockers = [...solid, ...doors, ...glass, ...screens.filter((s) => s.uid !== desk.uid)]
    const hits = points.flatMap((p) => firstHit(p, out, blockers, 3.05))
    if (hits.some((s) => s.kind === 'door')) return 'door'
    return hits.some((s) => s.kind === 'window') ? 'window' : false
  })

  return [
    flatCheck('mainWindow', mainSeesWindow),
    headWindow,
    footDoor,
    toiletBed,
    flatCheck('toiletMain', toiletSeesMain),
    sofaBack,
    deskBack,
  ]
}
