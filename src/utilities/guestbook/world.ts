/** Layout of the wall world: a stage for the couple and a grid of tables that reflows to any screen. */

export interface Point {
  x: number
  y: number
}

export interface Cell {
  tableNo: number
  /** Centre of the table's area. */
  cx: number
  cy: number
  width: number
  height: number
}

export interface WorldLayout {
  stage: { x: number; y: number; width: number; height: number }
  cells: Cell[]
  /** The whole floor below the stage: where guests at the entrance roam, in fractions of it. */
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
  const doorHeight = Math.round(height * 0.11)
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
      tableNo: i + 1,
      cx: left + ((i % columns) + 0.5) * cellWidth,
      cy: top + (row + 0.5) * cellHeight,
      width: cellWidth,
      height: cellHeight,
    })
  }
  const scale = Math.max(1, Math.min(5, Math.floor(Math.min(cellWidth / 70, cellHeight / 60))))
  return { stage, cells, floor, entrance, scale }
}

/** Feet position of a seat around the table, in cell fractions from the centre. */
export function seatOffset(seat: number): Point {
  // alternate front and back, spreading outwards; a second, wider ring after ten
  const angles = [90, 270, 30, 210, 150, 330, 60, 240, 120, 300]
  const ring = Math.floor(seat / angles.length) % 2
  const angle = ((angles[seat % angles.length] + ring * 15) * Math.PI) / 180
  const rx = ring ? 0.4 : 0.3
  const ry = ring ? 0.37 : 0.28
  return { x: Math.cos(angle) * rx, y: Math.sin(angle) * ry + 0.08 }
}

const STEP = { x: 0.07, y: 0.08 }
/** How far from the centre an avatar may stray, in cell fractions: it stays near its own table. */
export const ROAM = { x: 0.48, y: 0.45 }

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value))

/** `home` + the steps walked, kept inside the table's area. Returns the new steps-walked offset. */
export function walk(
  home: Point,
  walked: Point,
  direction: 'up' | 'down' | 'left' | 'right',
  top = -ROAM.y,
): Point {
  const dx = direction === 'left' ? -STEP.x : direction === 'right' ? STEP.x : 0
  const dy = direction === 'up' ? -STEP.y : direction === 'down' ? STEP.y : 0
  return {
    x: clamp(home.x + walked.x + dx, ROAM.x) - home.x,
    y: Math.max(top, clamp(home.y + walked.y + dy, ROAM.y)) - home.y,
  }
}

/** Rows at the entrance, in floor fractions up from the foot: the second pair fills in between. */
const ENTRANCE_ROWS = [0, 0.055, 0.0275, 0.0825]

/**
 * Where the nth of `count` guests at the entrance stands, in floor fractions: filling from the
 * middle, with room for nicknames below. A crowd takes four rows, closer together across the strip.
 */
export function entranceSpot(seat: number, count: number): Point {
  const rows = count > 40 ? 4 : 2
  const perRow = Math.max(10, Math.ceil(count / rows))
  const column = seat % perRow
  const aside = Math.ceil(column / 2) * (column % 2 ? -1 : 1)
  const row = Math.floor(seat / perRow) % rows
  const gap = 0.5 / perRow
  return { x: 0.53 + (aside + (row > 1 ? 0.5 : 0)) * gap, y: 0.95 - ENTRANCE_ROWS[row] }
}

const FLOOR_STEP = { x: 0.03, y: 0.045 }
const FLOOR_EDGE = 0.015

/** Like `walk`, but across the whole floor; `top` keeps a guest off the stage. */
export function walkFloor(
  home: Point,
  walked: Point,
  direction: 'up' | 'down' | 'left' | 'right',
  top: number,
): Point {
  const dx = direction === 'left' ? -FLOOR_STEP.x : direction === 'right' ? FLOOR_STEP.x : 0
  const dy = direction === 'up' ? -FLOOR_STEP.y : direction === 'down' ? FLOOR_STEP.y : 0
  const x = Math.max(FLOOR_EDGE, Math.min(1 - FLOOR_EDGE, home.x + walked.x + dx))
  const y = Math.max(top, Math.min(1, home.y + walked.y + dy))
  return { x: x - home.x, y: y - home.y }
}
