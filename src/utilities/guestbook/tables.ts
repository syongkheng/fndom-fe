/**
 * Original pixel art: a dressed wedding table with gilt chairs, place settings and candles, and the
 * vase that tells each apart. Each is painted once and kept, then stamped every frame in depth order.
 */
import { brush, type Brush } from './paint'
import { P } from './palette'
import { outlinePixels } from './sprite'
import { VASE_HEIGHT, VASE_WIDTH, vasePixels } from './vase'

export interface TableArt {
  image: HTMLCanvasElement
  /** Where the middle of the table top sits within the image. */
  cx: number
  cy: number
}

/** A gilt chair behind the table, seen from the front: only its back shows above the cloth. */
function backChair(b: Brush, x: number, bottom: number): void {
  const [lit, plain, shade, deep] = P.gold
  for (const post of [x, x + 6]) b.rect(shade, post, bottom - 13, 1, 13)
  b.rect(deep, x + 1, bottom - 15, 5, 1)
  b.rect(plain, x, bottom - 14, 7, 2)
  b.rect(lit, x + 1, bottom - 14, 3, 1)
  for (const spindle of [x + 2, x + 4]) b.rect(plain, spindle, bottom - 12, 1, 8)
  b.rect(shade, x + 1, bottom - 8, 5, 1)
}

/** A chair in profile at the table's side, its back away from the cloth. */
function sideChair(b: Brush, x: number, bottom: number, side: number): void {
  const [lit, plain, shade, deep] = P.gold
  const back = side < 0 ? x : x + 7
  const front = side < 0 ? x + 7 : x
  b.rect(P.shadow, x, bottom - 1, 10, 2)
  b.rect(deep, back + side, bottom - 15, 1, 15)
  b.rect(plain, back, bottom - 16, 1, 16)
  b.rect(lit, back, bottom - 16, 1, 4)
  b.rect(plain, back - side, bottom - 15, 1, 3)
  b.rect(P.ivory[0], x, bottom - 8, 8, 1)
  b.rect(P.ivory[2], x, bottom - 7, 8, 1)
  b.rect(shade, x, bottom - 6, 8, 1)
  b.rect(shade, front, bottom - 5, 1, 5)
  b.rect(deep, front - side * 2, bottom - 5, 1, 4)
}

/** Linen, a shade warmer than the flowers and faces around it: lit, plain, shaded, deep. */
const LINEN = ['#f8efd8', '#ecdfc0', '#cfbd96', '#a8946f']

/** The cloth falling in folds from the rim to a gilt hem. */
function cloth(b: Brush, cx: number, cy: number, rx: number, ry: number, drop: number): void {
  const [lit, plain, shade, deep] = LINEN
  for (let x = -rx; x < rx; x++) {
    const edge = Math.round(ry * Math.sqrt(1 - ((x + 0.5) / rx) ** 2))
    const fold = (x + rx) % 6
    const far = x > rx * 0.55
    const tone = fold === 5 ? deep : fold > 2 || far ? shade : plain
    b.rect(tone, cx + x, cy, 1, edge + drop)
    b.dot(P.gold[1], cx + x, cy + edge + drop - 2)
    b.dot(deep, cx + x, cy + edge + drop - 1)
  }
  b.oval(plain, cx, cy, rx, ry)
  b.oval(lit, cx - 1, cy - 1, rx - 2, ry - 1.5)
}

/** Plates with a gilt rim and candles, only where there is room for them. */
function settings(b: Brush, cx: number, cy: number, rx: number, ry: number): void {
  for (const [dx, dy] of [
    [-0.7, 0],
    [0.7, 0],
    [-0.38, 0.55],
    [0.38, 0.55],
  ]) {
    const x = cx + rx * dx
    const y = cy + ry * dy
    b.oval(P.gold[1], x, y, 3.5, 2)
    b.oval(P.ivory[0], x, y, 2.5, 1.5)
  }
  for (const side of [-1, 1]) {
    const x = cx + side * Math.round(rx * 0.5)
    b.rect(P.gold[2], x - 1, cy - 1, 3, 1)
    b.rect(P.ivory[0], x, cy - 5, 1, 4)
    b.dot('#ff9d45', x, cy - 6)
    b.dot(P.gold[0], x, cy - 7)
  }
}

function paintTable(rx: number, ry: number): TableArt | null {
  const drop = Math.max(4, Math.round(ry * 0.8))
  const above = ry + 18
  const image = document.createElement('canvas')
  image.width = (rx + 13) * 2
  image.height = above + ry + drop + 8
  const ctx = image.getContext('2d')
  if (!ctx) return null
  const b = brush(ctx)
  const cx = rx + 13
  const cy = above
  // a table too small for chairs is still a table
  const seated = rx >= 9

  b.oval(P.shadow, cx + 2, cy + drop + 2, rx + 3, ry + 2)
  if (seated) {
    for (const side of [-1, 1]) backChair(b, cx + Math.round(side * rx * 0.58) - 3, cy - ry + 4)
  }
  cloth(b, cx, cy, rx, ry, drop)
  b.oval(P.leaf[0], cx, cy + 1, rx * 0.44, ry * 0.46)
  b.oval(P.leaf[1], cx + 1, cy + 2, rx * 0.36, ry * 0.34)
  if (rx >= 12) settings(b, cx, cy, rx, ry)
  if (seated) {
    sideChair(b, cx - rx - 9, cy + Math.round(ry * 0.9), -1)
    sideChair(b, cx + rx + 1, cy + Math.round(ry * 0.9), 1)
  }
  return { image, cx, cy }
}

const painted = new Map<string, TableArt>()

/** A table without its flowers; sizes are in art pixels. */
export function tableArt(rx: number, ry: number): TableArt | null {
  const key = `${rx}|${ry}`
  const known = painted.get(key)
  if (known) return known
  const art = paintTable(rx, ry)
  if (!art) return null
  // a screen resized again and again must not keep every size it has had
  if (painted.size >= 200) painted.clear()
  painted.set(key, art)
  return art
}

const vases = new Map<number, HTMLCanvasElement>()

/** A table's own vase, one vase pixel per canvas pixel, with a margin of one for its outline. */
export function vaseArt(table: number): HTMLCanvasElement | null {
  const known = vases.get(table)
  if (known) return known
  const canvas = document.createElement('canvas')
  canvas.width = VASE_WIDTH + 2
  canvas.height = VASE_HEIGHT + 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const b = brush(ctx)
  const flowers = vasePixels(table)
  for (const p of [...outlinePixels(flowers), ...flowers]) {
    b.rect(p.color, p.x + 1, p.y + 1, p.w, p.h)
  }
  vases.set(table, canvas)
  return canvas
}
