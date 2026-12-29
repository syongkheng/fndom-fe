/**
 * Layout of the wall world: a stage for the couple, a carpeted walk straight up the middle to it,
 * tables as scenery in a grid either side that reflows to any screen, the entrance, and the floor the
 * guests stand on.
 */

import { COUPLE_HEIGHT } from './couple'
import { HAND, PERSON } from './sprite'
import { VASE_HEIGHT, VASE_WIDTH } from './vase'

export interface Point {
  x: number
  y: number
}

export interface Cell {
  /** Centre of the table's area. */
  cx: number
  cy: number
  width: number
  height: number
}

/** A rectangle, in pixels or in floor fractions. */
export interface Area {
  x: number
  y: number
  width: number
  height: number
}

/** The share of the floor's width each side border takes; nobody stands or walks in it. */
export const SIDE = 0.05

/**
 * Half the width of the carpet, in art pixels: room for the couple side by side all the way in. Nothing
 * may ever be put in its way, or they would have to part to get round it.
 */
export const CARPET = 32

export interface WorldLayout {
  /** The screen's own size. */
  width: number
  height: number
  stage: { x: number; y: number; width: number; height: number }
  cells: Cell[]
  /** The whole floor below the stage: where guests roam, in fractions of it. */
  floor: { x: number; y: number; width: number; height: number }
  /** The strip at the foot of the floor that no table uses. */
  entrance: { x: number; y: number; width: number; height: number }
  /** The width of the paved walk up the middle, which no table or standing place is on. */
  walk: number
  /** Integer pixel size of one sprite pixel. */
  scale: number
}

export function layoutWorld(tableCount: number, width: number, height: number): WorldLayout {
  const margin = Math.round(Math.min(width, height) * 0.02)
  // a crowded room gets a lower stage and more floor
  const stageHeight = Math.round(height * (tableCount > 24 ? 0.19 : 0.25))
  const stage = { x: width * 0.2, y: margin, width: width * 0.6, height: stageHeight - margin }
  const top = stageHeight + margin
  const areaWidth = width - margin * 2
  const floor = { x: margin, y: top, width: areaWidth, height: height - top - margin }
  // tall enough for the arch over it
  const doorHeight = Math.round(height * 0.14)
  const entrance = {
    x: width * 0.18,
    y: floor.y + floor.height - doorHeight,
    width: width * 0.64,
    height: doorHeight,
  }
  const areaHeight = floor.height - doorHeight
  // the walk up the middle holds the carpet, and what is left either side is for tables
  const u = pixel({ stage })
  const walk = Math.round(
    Math.max(Math.min(width * 0.2, height * 0.3), Math.min(width * 0.42, (CARPET + 4) * 2 * u)),
  )
  const half = (floor.width * (1 - SIDE * 2) - walk) / 2

  // the column count per side whose cells hold the largest 6:5 box
  let columns = 1
  let best = 0
  for (let c = 1; c <= Math.ceil(tableCount / 2); c++) {
    const rows = Math.ceil(tableCount / (c * 2))
    const fit = Math.min(half / c / 1.2, areaHeight / rows)
    if (fit > best) {
      best = fit
      columns = c
    }
  }
  const rows = Math.max(1, Math.ceil(tableCount / (columns * 2)))
  const cellWidth = Math.min(half / columns, (areaHeight / rows) * 1.8)
  const cellHeight = areaHeight / rows

  const cells: Cell[] = []
  for (let i = 0; i < tableCount; i++) {
    const row = Math.floor(i / (columns * 2))
    const at = i % (columns * 2)
    // a short last row is shared between the sides, and each side is centred
    const inRow = Math.min(columns * 2, tableCount - row * columns * 2)
    const onLeft = Math.ceil(inRow / 2)
    const side = at < onLeft ? -1 : 1
    const count = side < 0 ? onLeft : inRow - onLeft
    const index = side < 0 ? at : at - onLeft
    const centre = width / 2 + side * (walk / 2 + half / 2)
    cells.push({
      cx: centre + (index - (count - 1) / 2) * cellWidth,
      cy: top + (row + 0.5) * cellHeight,
      width: cellWidth,
      height: cellHeight,
    })
  }
  // people are never drawn coarser than the scenery round them
  const fits = Math.min(u, Math.floor(Math.min(cellWidth / 70, cellHeight / 62)))
  // however many tables there are, a large screen keeps people big enough to make out
  const scale = Math.max(1, fits, Math.min(2, Math.floor(Math.min(width, height) / 450)))
  return { width, height, stage, cells, floor, entrance, walk, scale }
}

/**
 * One art pixel, in screen pixels: the scenery's grid, held to the narrower side on a tall screen.
 * On a strip too short to stand the couple up at 2, it is 1.
 */
export const pixel = ({ stage }: Pick<WorldLayout, 'stage'>) =>
  coupleFeet(stage) < 2 * (COUPLE_HEIGHT + 2)
    ? 1
    : Math.max(2, Math.round(Math.min(stage.height, stage.width * 0.4) / 90))

/** How far down the screen the couple stand: at the foot of the rotunda. */
const coupleFeet = (stage: WorldLayout['stage']) => stage.y + stage.height * 0.88

/** The ribbon with the couple's names, or a moment's headline: at the top of the screen, over them. */
export function namesRibbon({ stage }: WorldLayout) {
  // type follows the narrower side, so a tall screen is not all lettering
  const size = Math.round(Math.max(18, Math.min(stage.height * 0.12, stage.width * 0.06)))
  return { size, y: stage.y + size * 0.75 }
}

/** The type size of a guest's note: compact, to hide little of the room, and still read across it. */
export const noteSize = ({ width, height }: Pick<WorldLayout, 'width' | 'height'>) =>
  Math.round(Math.max(14, Math.min(48, height * 0.021, width * 0.019)))

/**
 * The highest guests may stand, in floor fractions: with room between them and the floor's top for a
 * note of one line and its tail, or for the bobbing arrow that points them out.
 */
export function frontRow(layout: WorldLayout): number {
  const { floor, scale } = layout
  const above = Math.max(noteSize(layout) * 2.1 + 10, 16 * Math.max(2, scale))
  return (above + PERSON.tall * scale) / floor.height
}

/** From the middle of the carpet to a guest beside it, with room for arms thrown up in a cheer. */
const besideCarpet = (layout: WorldLayout) => CARPET * pixel(layout) + (HAND.x + 1) * layout.scale

/**
 * The carpet as guests' feet meet it, in floor fractions: the couple's alone while they walk in. It is
 * longer than the floor, so that there is no way round its ends.
 */
export function aisle(layout: WorldLayout): Area {
  const half = besideCarpet(layout) / layout.floor.width
  return { x: 0.5 - half, y: -1, width: half * 2, height: 3 }
}

/** Where the painted border down each side ends, in from the floor's edge. */
const border = (layout: WorldLayout) => layout.floor.width * SIDE + 3 * pixel(layout)

/** Where the arch stands: inside the entrance strip, so nobody's standing place is under it. */
export function archBox({ entrance }: WorldLayout) {
  const width = Math.min(entrance.width * 0.52, entrance.height * 2.4)
  return {
    x: entrance.x + (entrance.width - width) / 2,
    y: entrance.y,
    width,
    height: entrance.height,
  }
}

/** The gap the arch stands in, between the hedges and balustrades along the foot of the screen. */
export function doorway(layout: WorldLayout) {
  const arch = archBox(layout)
  const reach = 11 * pixel(layout)
  return { from: arch.x - reach, to: arch.x + arch.width + reach }
}

/** The candle lanterns down both sides of the carpet, where their feet stand: clear of the way in. */
export function lanterns(layout: WorldLayout): Point[] {
  const { floor, entrance } = layout
  const u = pixel(layout)
  const cx = floor.x + floor.width / 2
  const found: Point[] = []
  for (let y = floor.y + 30 * u; y <= entrance.y - 2 * u; y += 34 * u) {
    for (const side of [-1, 1]) found.push({ x: cx + side * (CARPET + 8) * u, y })
  }
  return found
}

export const tableRadius = (cell: Cell) => {
  const rx = cell.width * 0.19
  return { rx, ry: Math.min(cell.height * 0.14, rx * 0.6) }
}

/** Where a table's vase of flowers stands, and how large it is drawn. */
export function centrepiece(cell: Cell) {
  const { rx, ry } = tableRadius(cell)
  const scale = Math.max(1, Math.min(5, Math.round(rx / 16)))
  const bottom = cell.cy + ry * 0.35
  const width = VASE_WIDTH * scale
  const height = VASE_HEIGHT * scale
  return { x: cell.cx - width / 2, y: bottom - height, width, height, scale, bottom }
}

/** What nobody may stand in: the ponds either side of the way in, and the borders down both sides. */
export function solids(layout: WorldLayout): Area[] {
  const { floor, entrance } = layout
  const bankTop = entrance.y + entrance.height * 0.3
  const bank = (x: number, width: number) => ({
    x,
    y: bankTop,
    width: Math.max(0, width),
    height: floor.y + floor.height - bankTop,
  })
  const door = doorway(layout)
  const side = (x: number) => ({ x, y: floor.y, width: border(layout), height: floor.height })
  return [
    bank(floor.x, door.from - floor.x),
    bank(door.to, floor.x + floor.width - door.to),
    side(floor.x),
    side(floor.x + floor.width - border(layout)),
  ]
}

/** The solids as guests' feet meet them: in floor fractions, widened by half a sprite. */
export function walls(layout: WorldLayout): Area[] {
  const { floor, scale } = layout
  const half = (PERSON.half - 1) * Math.min(scale, 3)
  return solids(layout).map((area) => ({
    x: (area.x - half - floor.x) / floor.width,
    y: (area.y - floor.y) / floor.height,
    width: (area.width + half * 2) / floor.width,
    height: (area.height + 4) / floor.height,
  }))
}

/** A walk from the entrance or back out to it, in floor fractions per millisecond. */
export const STROLL = { x: 0.00012, y: 0.00025 }

/** The way out, in floor fractions: across the doorway, and how far down the ponds begin. */
export interface Way {
  from: number
  to: number
  bank: number
}

/** Between the two ponds, as guests' feet meet them. */
export function wayOut(layout: WorldLayout): Way {
  const [left, right] = walls(layout)
  return { from: left.x + left.width, to: right.x, bank: left.y }
}

export const inside = ({ x, y }: Point, area: Area) =>
  x > area.x && x < area.x + area.width && y > area.y && y < area.y + area.height

/**
 * Whether the straight line from `a` to `b` passes through `wall`. Exact: judged at sample points, a
 * line clipping a corner counted on one frame and not the next, and a walker went back and forth.
 */
export function crosses(a: Point, b: Point, wall: Area): boolean {
  let enter = 0
  let leave = 1
  for (const [from, to, low, high] of [
    [a.x, b.x, wall.x, wall.x + wall.width],
    [a.y, b.y, wall.y, wall.y + wall.height],
  ] as const) {
    if (from === to) {
      if (from <= low || from >= high) return false
      continue
    }
    const first = (low - from) / (to - from)
    const second = (high - from) / (to - from)
    enter = Math.max(enter, Math.min(first, second))
    leave = Math.min(leave, Math.max(first, second))
  }
  return enter < leave
}

/** The next point to head for on the way from `from` to `to`, going round any wall between. */
export function wayTo(from: Point, to: Point, barriers: Area[]): Point {
  const wall = barriers.find((area) => crosses(from, to, area))
  if (!wall) return to
  // round the side the destination is on: the near corner first, then the far one. A wall against the
  // floor's edge has only the one way round.
  const left = wall.x > 0 && (to.x < wall.x + wall.width / 2 || wall.x + wall.width >= 1)
  const x = left ? wall.x - 0.005 : wall.x + wall.width + 0.005
  const below = { x, y: wall.y + wall.height + 0.005 }
  const above = { x, y: wall.y - 0.005 }
  return crosses(from, above, wall) ? below : above
}

/** A crowded floor draws everyone smaller, but never below 2 where the screen allows it. */
export function crowdScale({ floor, entrance, walk, scale }: WorldLayout, count: number): number {
  const lawns = (floor.width * (1 - SIDE * 2) - walk) * (entrance.y - floor.y)
  const each = lawns / Math.max(1, count)
  const fits = Math.floor(Math.sqrt(each / (PERSON.half * 2 * PERSON.tall * 2.2)))
  return Math.max(Math.min(2, scale), Math.min(scale, fits))
}

/** Where guests appear: along the entrance strip, in floor fractions. */
export const doorSpot = (guestId: number): Point => ({
  x: 0.5 + (((guestId * 0.618) % 1) - 0.5) * 0.14,
  y: 0.97,
})

/** As many standing places as a guestbook can have guests. */
const MAX_SPOTS = 500

/**
 * Standing places among the tables, in floor fractions, all of them on the lawns: the carpet is the
 * couple's. Each is the free point farthest from those before it, so the first hundred already cover
 * the room and later guests fill the gaps.
 */
export function floorSpots(layout: WorldLayout): Point[] {
  const { floor, entrance, cells, scale, walk } = layout
  const size = Math.min(scale, 3)
  // half a person in from the painted borders, and out from the walk
  const margin = border(layout) + PERSON.half * size
  const middle = floor.x + floor.width / 2
  const aside = Math.max(walk / 2 + PERSON.half * size, besideCarpet(layout))
  const step = Math.max(6, Math.round(floor.width / 120))
  // a guest standing here would hide the flowers
  const hidesFlowers = (x: number, y: number) =>
    cells
      .map(centrepiece)
      .some(
        (vase) =>
          x > vase.x - PERSON.half * size &&
          x < vase.x + vase.width + PERSON.half * size &&
          y > vase.y &&
          y < vase.bottom + PERSON.tall * size,
      )
  const free: Point[] = []
  const front = floor.y + frontRow(layout) * floor.height
  for (let y = front + 1; y <= entrance.y - 4; y += step) {
    for (let x = floor.x + margin; x <= floor.x + floor.width - margin; x += step) {
      if (Math.abs(x - middle) >= aside && !hidesFlowers(x, y)) free.push({ x, y })
    }
  }

  // squared distance to the nearest chosen place; people need more room across than down
  const apart = free.map(() => Infinity)
  const spots: Point[] = []
  let next = Math.floor(free.length / 2)
  while (spots.length < Math.min(MAX_SPOTS, free.length)) {
    const spot = free[next]
    spots.push({ x: (spot.x - floor.x) / floor.width, y: (spot.y - floor.y) / floor.height })
    let farthest = 0
    free.forEach((point, i) => {
      apart[i] = Math.min(apart[i], (point.x - spot.x) ** 2 + ((point.y - spot.y) * 0.75) ** 2)
      if (apart[i] > apart[farthest]) farthest = i
    })
    next = farthest
  }
  return spots
}

const STEP = { x: 0.03, y: 0.045 }

/** How many steps `b` is from `a`. */
export const stepsApart = (a: Point, b: Point) =>
  Math.sqrt(((a.x - b.x) / STEP.x) ** 2 + ((a.y - b.y) / STEP.y) ** 2)

/** One step from `from` across the floor; `top` keeps a guest off the stage. */
export function walkFloor(
  from: Point,
  direction: 'up' | 'down' | 'left' | 'right',
  top: number,
): Point {
  const dx = direction === 'left' ? -STEP.x : direction === 'right' ? STEP.x : 0
  const dy = direction === 'up' ? -STEP.y : direction === 'down' ? STEP.y : 0
  return {
    x: Math.max(SIDE, Math.min(1 - SIDE, from.x + dx)),
    y: Math.max(top, Math.min(1, from.y + dy)),
  }
}
