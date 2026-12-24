/**
 * Layout of the wall world: a stage for the couple, tables as scenery in a grid that reflows to any
 * screen, the entrance, and the floor the guests stand on.
 */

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

export interface WorldLayout {
  stage: { x: number; y: number; width: number; height: number }
  cells: Cell[]
  /** The whole floor below the stage: where guests roam, in fractions of it. */
  floor: { x: number; y: number; width: number; height: number }
  /** The strip at the foot of the floor that no table uses. */
  entrance: { x: number; y: number; width: number; height: number }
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

  // the column count whose cells hold the largest 6:5 box
  let columns = 1
  let best = 0
  for (let c = 1; c <= tableCount; c++) {
    const rows = Math.ceil(tableCount / c)
    const fit = Math.min(areaWidth / c / 1.2, areaHeight / rows)
    if (fit > best) {
      best = fit
      columns = c
    }
  }
  const rows = Math.max(1, Math.ceil(tableCount / columns))
  const cellWidth = Math.min(areaWidth / columns, (areaHeight / rows) * 1.8)
  const cellHeight = areaHeight / rows

  const cells: Cell[] = []
  for (let i = 0; i < tableCount; i++) {
    const row = Math.floor(i / columns)
    // the last row is centred
    const inRow = Math.min(columns, tableCount - row * columns)
    const left = (width - inRow * cellWidth) / 2
    cells.push({
      cx: left + ((i % columns) + 0.5) * cellWidth,
      cy: top + (row + 0.5) * cellHeight,
      width: cellWidth,
      height: cellHeight,
    })
  }
  const scale = Math.max(1, Math.min(5, Math.floor(Math.min(cellWidth / 70, cellHeight / 60))))
  return { stage, cells, floor, entrance, scale }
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

/** A crowded floor draws everyone smaller, but never below 2 where the screen allows it. */
export function crowdScale({ floor, scale }: WorldLayout, count: number): number {
  const each = (floor.width * floor.height) / Math.max(1, count)
  const fits = Math.floor(Math.sqrt(each / (16 * 23 * 1.8)))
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
 * Standing places among the tables, in floor fractions. Each is the free point farthest from those
 * before it, so the first hundred already cover the room and later guests fill the gaps.
 */
export function floorSpots({ floor, entrance, cells, scale }: WorldLayout): Point[] {
  const size = Math.min(scale, 3)
  const margin = floor.width * 0.03
  const step = Math.max(6, Math.round(floor.width / 120))
  // a guest standing here would hide the flowers
  const hidesFlowers = (x: number, y: number) =>
    cells
      .map(centrepiece)
      .some(
        (vase) =>
          x > vase.x - 8 * size &&
          x < vase.x + vase.width + 8 * size &&
          y > vase.y &&
          y < vase.bottom + 23 * size,
      )
  const free: Point[] = []
  for (let y = floor.y + 23 * size + 4; y <= entrance.y - 4; y += step) {
    for (let x = floor.x + margin; x <= floor.x + floor.width - margin; x += step) {
      if (!hidesFlowers(x, y)) free.push({ x, y })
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
const EDGE = 0.015

/** One step from `from` across the floor; `top` keeps a guest off the stage. */
export function walkFloor(
  from: Point,
  direction: 'up' | 'down' | 'left' | 'right',
  top: number,
): Point {
  const dx = direction === 'left' ? -STEP.x : direction === 'right' ? STEP.x : 0
  const dy = direction === 'up' ? -STEP.y : direction === 'down' ? STEP.y : 0
  return {
    x: Math.max(EDGE, Math.min(1 - EDGE, from.x + dx)),
    y: Math.max(top, Math.min(1, from.y + dy)),
  }
}
