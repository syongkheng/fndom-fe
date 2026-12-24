/** Original pixel-art table centrepieces: a small vase of flowers on a 14×18 grid, one per table. */
import { shade, type Pixels } from './sprite'

export const VASE_WIDTH = 14
export const VASE_HEIGHT = 18

type Rect = [x: number, y: number, w: number, h: number]

/** Each shape lists its mouth first; `mouth` is the row the stems go into. */
const SHAPES: { mouth: number; body: Rect[] }[] = [
  // round
  {
    mouth: 11,
    body: [
      [5, 11, 4, 1],
      [4, 12, 6, 1],
      [3, 13, 8, 3],
      [4, 16, 6, 2],
    ],
  },
  // tall
  {
    mouth: 9,
    body: [
      [4, 9, 6, 1],
      [5, 10, 4, 8],
    ],
  },
  // jar
  {
    mouth: 11,
    body: [
      [4, 11, 6, 1],
      [3, 13, 8, 5],
      [4, 12, 6, 1],
    ],
  },
  // goblet
  {
    mouth: 11,
    body: [
      [3, 11, 8, 2],
      [4, 13, 6, 1],
      [6, 14, 2, 3],
      [4, 17, 6, 1],
    ],
  },
  // bottle
  {
    mouth: 9,
    body: [
      [5, 9, 4, 1],
      [6, 10, 2, 3],
      [4, 13, 6, 5],
    ],
  },
]
const GLAZES = ['#f4f1ea', '#6fa8c9', '#c97b5a', '#7fae8a', '#d9ac62', '#9b83c4', '#e49ab0']
const PETALS = [
  '#ff7aa2',
  '#ffd65a',
  '#ff8a5c',
  '#c9a0ff',
  '#ffffff',
  '#ff5d5d',
  '#8fd0ff',
  '#f7a8d8',
]
const LEAF = '#5e9c62'
const HEART = '#8b5a2b'

type Add = (color: string, ...rects: Rect[]) => void

/** Flower heads, drawn around their centre. */
const BLOOMS: ((add: Add, x: number, y: number, petal: string) => void)[] = [
  // daisy
  (add, x, y, petal) => {
    add(petal, [x - 1, y, 3, 1], [x, y - 1, 1, 3])
    add('#ffd65a', [x, y, 1, 1])
  },
  // tulip
  (add, x, y, petal) =>
    add(petal, [x - 1, y - 2, 1, 1], [x + 1, y - 2, 1, 1], [x - 1, y - 1, 3, 2]),
  // rose
  (add, x, y, petal) => {
    add(petal, [x - 1, y - 1, 3, 3])
    add(shade(petal, -30), [x, y, 1, 1])
  },
  // lavender
  (add, x, y, petal) =>
    add(petal, [x, y - 2, 1, 1], [x - 1, y - 1, 1, 1], [x + 1, y, 1, 1], [x, y, 1, 2]),
  // blossom sprig
  (add, x, y, petal) =>
    add(petal, [x - 2, y, 1, 1], [x, y - 2, 1, 1], [x + 2, y - 1, 1, 1], [x, y, 2, 2]),
  // sunflower
  (add, x, y, petal) => {
    add(petal, [x - 1, y - 2, 3, 5], [x - 2, y - 1, 5, 3])
    add(HEART, [x - 1, y - 1, 3, 3])
  },
]

/** Where the flower heads sit, relative to the middle of the mouth. */
const ARRANGEMENTS: [dx: number, dy: number][][] = [
  // fan
  [
    [-4, -3],
    [4, -3],
    [0, -6],
  ],
  // bunch
  [
    [-3, -5],
    [3, -5],
    [0, -2],
  ],
  // one high, one low
  [
    [2, -6],
    [-2, -3],
  ],
]

/**
 * The centrepiece of one table, always the same for that table. Shape, glaze and flower cycle with
 * periods 5, 7 and 6, so no two of the first 210 tables look alike.
 */
export function vasePixels(table: number): Pixels[] {
  const out: Pixels[] = []
  const add: Add = (color, ...rects) => {
    for (const [x, y, w, h] of rects) out.push({ x, y, w, h, color })
  }
  const { mouth, body } = SHAPES[table % SHAPES.length]
  const glaze = GLAZES[table % GLAZES.length]
  const bloom = BLOOMS[table % BLOOMS.length]
  const petal = PETALS[(table * 3) % PETALS.length]
  const heads = ARRANGEMENTS[Math.floor(table / 2) % ARRANGEMENTS.length]

  // stems step from the mouth to each head
  for (const [dx, dy] of heads) {
    for (let i = 0; i < -dy; i++) add(LEAF, [7 + Math.round((dx * i) / -dy), mouth - i, 1, 1])
  }
  add(LEAF, [5, mouth - 2, 2, 1], [8, mouth - 1, 2, 1])
  for (const [dx, dy] of heads) bloom(add, 7 + dx, mouth + dy, petal)

  add(glaze, ...body)
  add(shade(glaze, -25), body[0])
  const belly = body.reduce((widest, rect) => (rect[2] >= widest[2] ? rect : widest))
  add(shade(glaze, 40), [belly[0] + 1, belly[1], 1, belly[3]])
  return out
}

const drawn = new Map<number, Pixels[]>()

/** Draws at integer scale with the vase's foot at (`x`, `bottom`), centred horizontally. */
export function drawVase(
  ctx: CanvasRenderingContext2D,
  table: number,
  x: number,
  bottom: number,
  scale: number,
): void {
  let pixels = drawn.get(table)
  if (!pixels) drawn.set(table, (pixels = vasePixels(table)))
  const left = Math.round(x - (VASE_WIDTH * scale) / 2)
  const top = Math.round(bottom - VASE_HEIGHT * scale)
  for (const p of pixels) {
    ctx.fillStyle = p.color
    ctx.fillRect(left + p.x * scale, top + p.y * scale, p.w * scale, p.h * scale)
  }
}
