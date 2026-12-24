/**
 * The garden behind the wall, in original pixel art: a late-afternoon sky, dark trees and cypresses,
 * a stone rotunda at the head of wide steps, lawns either side of a paved walk with a fountain,
 * balustrades, clipped hedges and roses. Everything still is drawn once into the backdrop; only the
 * water is redrawn each frame. The colours are kept soft, so people and words stay the brightest.
 */
import { fountain, SIDE, type WorldLayout } from './world'

/** Each material comes lit, plain and shaded. */
export const G = {
  skyTop: '#7298a3',
  skyLow: '#d3cfa9',
  cloud: ['#f0e3bf', '#dccfaa', '#bdb99f'],
  farTree: ['#628169', '#476557', '#3a564b'],
  tree: ['#3a5c46', '#243f36', '#18302b'],
  cypress: ['#93ab5f', '#5b7f47', '#355639'],
  hedge: ['#93a965', '#4a6b43', '#28442f'],
  lawn: ['#6d8655', '#5d784d', '#4d6844'],
  stone: ['#d9cdae', '#bcae90', '#8f836c'],
  water: ['#b9cfc4', '#7fa39f', '#4d727a'],
  rose: ['#f0b9bd', '#d8858f', '#a95d6d'],
  leaf: '#4f8658',
  leafDark: '#31503a',
  light: '#f5d89a',
  heart: '#ffd65a',
}
export const PETALS = ['#eaa7b6', '#f4ecdc', '#d8858f', '#c6a4cf', '#f0cdb2', '#e59a86']

export type Fill = (color: string, x: number, y: number, w: number, h: number) => void

export const filler =
  (ctx: CanvasRenderingContext2D): Fill =>
  (color, x, y, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }

/** The same "random" number for the same `n`, so nothing reshuffles on a resize. */
export function noise(n: number, size: number): number {
  let hash = Math.imul(n + 1, 0x9e3779b1)
  hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b)
  return ((hash ^ (hash >>> 13)) >>> 0) % size
}

/** An ellipse stepped in rows of `u`, so its edge stays pixel art. */
export function oval(
  fill: Fill,
  color: string,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  u: number,
): void {
  for (let y = -ry; y < ry; y += u) {
    const half = rx * Math.sqrt(Math.max(0, 1 - ((y + u / 2) / ry) ** 2))
    const w = Math.round((half * 2) / u) * u
    fill(color, cx - w / 2, cy + y, w, u)
  }
}

/** A flower head: four petals round a heart. */
export function bloom(fill: Fill, x: number, y: number, size: number, petal: string): void {
  fill(petal, x - size, y, size * 3, size)
  fill(petal, x, y - size, size, size * 3)
  fill(G.heart, x, y, size, size)
}

/** Leaves with a flower on top, somewhere near (`x`, `y`). */
export function spray(fill: Fill, x: number, y: number, u: number, n: number): void {
  const dx = (noise(n, 5) - 2) * u
  const dy = (noise(n + 101, 5) - 2) * u
  fill(G.leafDark, x - u * 3 + dy, y - u + dx, u * 4, u * 3)
  fill(G.leaf, x - u + dx, y - u * 3 + dy, u * 3, u * 4)
  const size = u * (noise(n + 7, 3) === 0 ? 2 : 1)
  bloom(fill, x + dx, y + dy, size, PETALS[noise(n + 13, PETALS.length)])
}

/** A clump of foliage lit from the upper left. */
function foliage(
  fill: Fill,
  [lit, plain, shaded]: string[],
  x: number,
  y: number,
  r: number,
  u: number,
  n: number,
): void {
  oval(fill, shaded, x, y, r, r * 0.85, u)
  oval(fill, plain, x - r * 0.12, y - r * 0.14, r * 0.82, r * 0.68, u)
  for (let i = 0; i < r / u; i++) {
    const dx = ((noise(n * 31 + i, 100) - 62) / 100) * r
    const dy = ((noise(n * 37 + i, 100) - 70) / 100) * r
    fill(lit, x + dx, y + dy, u * 2, u)
  }
}

/** A rose bush: leaves and clustered pink heads. */
export function roses(fill: Fill, x: number, y: number, r: number, u: number, n: number): void {
  foliage(fill, G.hedge, x, y, r, u, n)
  for (let i = 0; i < 12; i++) {
    const at = n * 41 + i
    const hx = x + ((noise(at, 100) - 50) / 100) * r * 1.6
    const hy = y + ((noise(at + 3, 100) - 62) / 100) * r
    const size = u * (noise(at + 9, 4) === 0 ? 2 : 1)
    fill(G.rose[2], hx - size, hy, size * 3, size * 2)
    fill(G.rose[1], hx - size, hy, size * 3, size)
    fill(G.rose[1], hx, hy - size, size, size * 3)
    fill(G.rose[0], hx, hy - size, size, size)
  }
}

/** A clipped hedge: a flat lit top over a shaded face. */
export function hedge(
  fill: Fill,
  x: number,
  y: number,
  width: number,
  height: number,
  u: number,
): void {
  const [lit, plain, shaded] = G.hedge
  const top = Math.max(u * 2, height * 0.26)
  fill(plain, x, y, width, height)
  fill(lit, x, y, width, top)
  fill(shaded, x, y + height * 0.72, width, height * 0.28)
  for (let i = 0; i < (width * height) / (u * u * 18); i++) {
    const dx = noise(i + Math.round(x), 1000) * (width / 1000)
    const dy = noise(i + Math.round(y) + 5000, 1000) * (height / 1000)
    fill(dy < top ? plain : i % 2 ? shaded : lit, x + dx, y + dy, u, u)
  }
}

/** A rail on turned posts. */
export function balustrade(
  fill: Fill,
  x: number,
  y: number,
  width: number,
  height: number,
  u: number,
): void {
  const [lit, plain, shaded] = G.stone
  const rail = Math.max(u * 2, height * 0.18)
  fill(G.tree[2], x, y + rail, width, height - rail * 1.8)
  for (let at = x + u * 2; at < x + width - u * 3; at += u * 7) {
    fill(plain, at + u, y + rail, u * 2, height - rail * 2)
    fill(plain, at, y + height * 0.42, u * 4, height * 0.28)
    fill(lit, at + u, y + rail, u, height - rail * 2)
  }
  fill(plain, x, y, width, rail)
  fill(lit, x, y, width, u)
  fill(shaded, x, y + rail - u, width, u)
  fill(plain, x, y + height - rail * 0.8, width, rail * 0.8)
  fill(shaded, x, y + height - u, width, u)
}

/** A stone urn brimming with flowers, standing on `bottom`. */
export function urn(fill: Fill, x: number, bottom: number, u: number, n: number): void {
  const [lit, plain, shaded] = G.stone
  fill(shaded, x - u * 4, bottom - u * 2, u * 9, u * 2)
  fill(plain, x - u * 3, bottom - u * 3, u * 7, u)
  fill(plain, x - u, bottom - u * 6, u * 3, u * 3)
  fill(plain, x - u * 5, bottom - u * 11, u * 11, u * 5)
  fill(lit, x - u * 6, bottom - u * 12, u * 13, u * 2)
  fill(lit, x - u * 4, bottom - u * 10, u * 2, u * 3)
  fill(shaded, x + u * 3, bottom - u * 10, u * 3, u * 4)
  roses(fill, x, bottom - u * 15, u * 7, u, n)
}

/** Where the far lawn and the terrace begin: the top of the guests' floor. */
export const terrace = ({ floor }: WorldLayout) => floor.y

/** The rotunda stands behind the couple, its dome below the title. */
export function pavilionBox({ stage }: WorldLayout) {
  const width = Math.min(stage.width * 0.62, stage.height * 2.2)
  const top = stage.y + stage.height * 0.31
  return {
    x: stage.x + (stage.width - width) / 2,
    y: top,
    width,
    height: stage.y + stage.height * 0.88 - top,
  }
}

function drawSky(
  fill: Fill,
  ctx: CanvasRenderingContext2D,
  width: number,
  ground: number,
  u: number,
) {
  const sky = ctx.createLinearGradient(0, 0, 0, ground)
  sky.addColorStop(0, G.skyTop)
  sky.addColorStop(0.75, G.skyLow)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, ground)
  const r = ground * 0.17
  for (const [i, share] of [0.07, 0.29, 0.67, 0.9].entries()) {
    const x = width * share
    const y = ground * (0.22 + noise(i, 14) / 100)
    const puffs = [
      [-1.5, 0.35, 0.8],
      [-0.5, -0.1, 1.15],
      [0.6, 0.05, 1],
      [1.6, 0.4, 0.7],
      [-2.4, 0.6, 0.5],
      [0.1, -0.7, 0.75],
      [2.5, 0.65, 0.45],
    ]
    for (const [tone, color] of [G.cloud[2], G.cloud[1], G.cloud[0]].entries()) {
      for (const [dx, dy, size] of puffs) {
        const shrink = r * size * (1 - tone * 0.14)
        oval(
          fill,
          color,
          x + dx * r - tone * u * 2,
          y + dy * r - tone * u * 3,
          shrink,
          shrink * 0.66,
          u,
        )
      }
    }
  }
}

/** Two depths of woodland, then tall slim cypresses standing in front. */
function drawTrees(fill: Fill, width: number, ground: number, u: number): void {
  const r = Math.max(18, ground * 0.19)
  const rows = [
    { tones: G.farTree, rise: 2.2, step: 1.2 },
    { tones: G.tree, rise: 1.25, step: 1 },
  ]
  for (const [row, { tones, rise, step }] of rows.entries()) {
    for (let x = 0, i = row * 60; x < width + r; x += r * step, i++) {
      const size = r * (0.75 + noise(i, 8) / 16)
      // lower behind the title and the rotunda, so the sky opens there
      const middle = Math.max(0, 1 - Math.abs(x / width - 0.5) * 4)
      const y = ground - r * (rise - middle * 0.55) - (noise(i + 3, 7) * r) / 14
      fill(tones[2], x - size, y, size * 2, ground - y)
      foliage(fill, tones, x, y, size, u, i)
    }
  }
}

function cypress(fill: Fill, x: number, bottom: number, height: number, u: number, n: number) {
  const half = height * 0.14
  const [lit, plain, shaded] = G.cypress
  for (let y = 0, i = 0; y < height; y += u * 2, i++) {
    const share = y / height
    const taper = Math.min(1, share * 1.25) * (share > 0.94 ? 0.6 : 1)
    const w = Math.max(u, Math.round((half * taper + (noise(n + i, 4) - 1.5) * u) / u) * u)
    const top = bottom - height + y
    fill(shaded, x - w, top, w * 2, u * 2)
    fill(plain, x - w, top, w * 1.3, u * 2)
    fill(lit, x - w, top + (noise(n + i + 90, 2) ? u : 0), w * (0.35 + noise(n + i, 5) / 12), u)
    if (noise(n + i + 200, 3) === 0) fill(shaded, x - w * 0.2, top, u * 2, u)
  }
}

/** The raised side terraces: roses and urns over a balustrade, either side of the steps. */
function drawUpperGarden(fill: Fill, layout: WorldLayout, width: number, u: number): void {
  const { stage } = layout
  const ground = terrace(layout)
  const high = stage.height * 0.2
  for (const side of [0, 1]) {
    const from = side ? stage.x + stage.width * 0.86 : 0
    const to = side ? width : stage.x + stage.width * 0.14
    hedge(fill, from, ground - high * 2.1, to - from, high * 1.2, u)
    for (let x = from + high * 0.6, i = 0; x < to; x += high * 1.15, i++) {
      roses(fill, x, ground - high * 1.05, high * 0.42, u, 40 + side * 30 + i)
    }
    balustrade(fill, from, ground - high, to - from, high, u)
    const post = side ? from + u * 8 : to - u * 8
    fill(G.stone[1], post - u * 5, ground - high * 1.5, u * 11, high * 1.5)
    fill(G.stone[0], post - u * 6, ground - high * 1.5, u * 13, u * 2)
    fill(G.stone[2], post + u * 3, ground - high * 1.5 + u * 2, u * 3, high * 1.5 - u * 2)
    urn(fill, post, ground - high * 1.5, u, 90 + side)
  }
}

/** A white stone rotunda on a plinth, with wide steps down to the walk. */
function drawPavilion(fill: Fill, layout: WorldLayout, u: number): void {
  const { stage } = layout
  const box = pavilionBox(layout)
  const [lit, plain, shaded] = G.stone
  const middle = box.x + box.width / 2
  const deck = box.y + box.height
  const ground = terrace(layout)

  // dark leaves inside, so the couple stand out
  oval(fill, G.tree[2], middle, box.y + box.height * 0.6, box.width * 0.44, box.height * 0.62, u)

  // the dome: three tones, then a finial
  const rise = stage.height * 0.13
  for (let y = 0; y < rise; y += u) {
    const half = (box.width / 2) * Math.sqrt(1 - (1 - (y + u) / (rise + u)) ** 2)
    const top = box.y - rise + y
    fill(plain, middle - half, top, half * 2, u)
    fill(lit, middle - half, top, half * 0.8, u)
    fill(shaded, middle + half * 0.55, top, half * 0.45, u)
    fill(shaded, middle - half * 0.34, top, u, u)
    fill(shaded, middle + half * 0.18, top, u, u)
  }
  fill(plain, middle - u, box.y - rise - u * 5, u * 2, u * 5)
  fill(lit, middle - u * 2, box.y - rise - u * 7, u * 4, u * 3)

  for (const share of [-0.47, -0.33, 0.33, 0.47]) {
    const x = middle + box.width * share
    const w = u * (Math.abs(share) > 0.4 ? 6 : 4)
    fill(plain, x - w / 2, box.y, w, box.height)
    fill(lit, x - w / 2, box.y, w * 0.35, box.height)
    fill(shaded, x + w * 0.2, box.y, w * 0.3, box.height)
    fill(lit, x - w, box.y + u * 4, w * 2, u * 2)
    fill(plain, x - w, deck - u * 3, w * 2, u * 3)
  }
  fill(plain, box.x - u * 5, box.y, box.width + u * 10, u * 4)
  fill(lit, box.x - u * 6, box.y, box.width + u * 12, u)
  fill(shaded, box.x - u * 4, box.y + u * 4, box.width + u * 8, u)

  // plinth, then steps that widen as they come down
  const steps = 4
  const tread = (ground - deck) / steps
  for (let i = 0; i < steps; i++) {
    const half = box.width * (0.56 + i * 0.07)
    fill(lit, middle - half, deck + tread * i, half * 2, tread * 0.45)
    fill(i % 2 ? plain : shaded, middle - half, deck + tread * (i + 0.45), half * 2, tread * 0.55)
  }
  for (const side of [-1, 1]) {
    urn(fill, middle + side * (box.width / 2 + u * 12), deck + tread, u, 95 + side)
  }
}

/** Two lawns with stone edging either side of a paved walk, which widens round the fountain. */
function drawTerrace(fill: Fill, layout: WorldLayout, width: number, height: number, u: number) {
  const ground = terrace(layout)
  const pool = fountain(layout)
  const [lit, plain, shaded] = G.stone
  const middle = width / 2

  fill(plain, 0, ground, width, height - ground)
  // paving: courses that grow towards the front, joints staggered
  for (let y = ground, row = 0; y < height; row++) {
    const course = u * 5 + ((y - ground) / (height - ground)) * u * 8
    const slab = course * 2.6
    for (
      let x = middle - Math.ceil(middle / slab) * slab - (row % 2) * (slab / 2);
      x < width;
      x += slab
    ) {
      const tone = noise(row * 97 + Math.round(x), 9)
      if (tone < 3) fill(tone ? lit : '#b0a286', x, y, slab - u, course - u)
      fill(shaded, x, y, u, course)
    }
    fill(shaded, 0, y, width, u)
    y += course
  }

  const walk = pool.rx * 1.16
  const top = ground + u * 6
  const bottom = layout.entrance.y - u * 2
  for (const side of [0, 1]) {
    const x = side ? middle + walk : floorEdge(layout)
    const w = (side ? width - floorEdge(layout) : middle - walk) - x
    fill(lit, x - u * 2, top - u * 2, w + u * 4, bottom - top + u * 4)
    fill(shaded, x - u * 2, bottom + u, w + u * 4, u * 2)
    fill(G.lawn[1], x, top, w, bottom - top)
    const band = Math.max(u * 12, (bottom - top) / 9)
    for (let y = top; y < bottom; y += band * 2)
      fill(G.lawn[0], x, y, w, Math.min(band, bottom - y))
    for (let i = 0; i < (w * (bottom - top)) / 1500; i++) {
      const gx = x + noise(i + side * 9000, 4096) * ((w - u * 2) / 4096)
      const gy = top + noise(i + 7000 + side * 9000, 4096) * ((bottom - top - u * 2) / 4096)
      fill(i % 3 ? G.lawn[2] : G.lawn[0], gx, gy, u, u * 2)
      if (i % 43 === 0) fill(PETALS[i % 2], gx + u, gy, u, u)
    }
    // the curb and the border hedge throw a little shade
    fill(G.lawn[2], x, top, w, u * 3)
    fill(G.lawn[2], side ? x + w - u * 4 : x, top, u * 4, bottom - top)
  }
  // the round court the fountain stands in
  oval(fill, shaded, middle, pool.cy + u * 2, pool.rx * 1.5, pool.ry * 1.75, u)
  oval(fill, lit, middle, pool.cy, pool.rx * 1.45, pool.ry * 1.65, u)
  oval(fill, plain, middle, pool.cy, pool.rx * 1.32, pool.ry * 1.45, u)
}

/** Where the side borders end. */
const floorEdge = ({ floor }: WorldLayout) => floor.x + floor.width * SIDE

function drawFountain(fill: Fill, layout: WorldLayout, u: number): void {
  const { cx, cy, rx, ry } = fountain(layout)
  const [lit, plain, shaded] = G.stone
  oval(fill, shaded, cx, cy + u * 4, rx, ry, u)
  oval(fill, plain, cx, cy + u * 2, rx, ry, u)
  oval(fill, lit, cx, cy - u, rx, ry, u)
  oval(fill, shaded, cx, cy - u, rx * 0.86, ry * 0.8, u)
  oval(fill, G.water[1], cx, cy, rx * 0.84, ry * 0.72, u)
  oval(fill, G.water[2], cx + rx * 0.14, cy + ry * 0.12, rx * 0.56, ry * 0.45, u)

  const stem = rx * 0.6
  fill(plain, cx - rx * 0.08, cy - stem, rx * 0.16, stem)
  fill(lit, cx - rx * 0.08, cy - stem, rx * 0.05, stem)
  fill(shaded, cx - rx * 0.16, cy - u * 2, rx * 0.32, u * 3)
  oval(fill, shaded, cx, cy - stem + u * 2, rx * 0.38, ry * 0.3, u)
  oval(fill, lit, cx, cy - stem, rx * 0.4, ry * 0.3, u)
  oval(fill, G.water[0], cx, cy - stem, rx * 0.3, ry * 0.18, u)
  fill(plain, cx - u, cy - stem - rx * 0.22, u * 2, rx * 0.22)
  fill(lit, cx - u * 2, cy - stem - rx * 0.27, u * 4, u * 3)
}

/** Drops falling from the bowl and glints on the pool: a handful of squares a frame. */
export function drawWater(
  ctx: CanvasRenderingContext2D,
  layout: WorldLayout,
  timeMs: number,
): void {
  const fill = filler(ctx)
  const { cx, cy, rx, ry } = fountain(layout)
  const u = pixel(layout)
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1
    const fall = (timeMs / 900 + i / 10) % 1
    const x = cx + side * rx * (0.34 + fall * 0.16 + (i % 3) * 0.02)
    fill(G.water[0], x, cy - rx * 0.6 + fall * fall * rx * 0.6, u, u * 2)
  }
  for (let i = 0; i < 4; i++) {
    const at = Math.floor(timeMs / 450) + i * 7
    const x = cx + ((noise(at, 100) - 50) / 100) * rx * 1.3
    fill(G.water[0], x, cy + ((noise(at + 1, 100) - 40) / 100) * ry, u * 3, u)
  }
}

/** Hedges down both sides, broken by rose beds and balustrade. */
function drawBorders(fill: Fill, layout: WorldLayout, width: number, u: number): void {
  const edge = floorEdge(layout)
  const ground = terrace(layout)
  const bottom = layout.entrance.y
  const piece = (bottom - ground) / 5
  for (const side of [0, 1]) {
    const x = side ? width - edge : 0
    for (let i = 0; i < 5; i++) {
      const y = ground + piece * i
      // nearer pieces reach a little further in, for depth
      const deep = edge * (0.82 + i * 0.045)
      const at = side ? width - deep : 0
      if (i % 2) {
        balustrade(fill, x, y + piece * 0.3, edge, Math.min(piece * 0.5, edge * 0.9), u)
        roses(fill, x + edge / 2, y + piece * 0.82, edge * 0.42, u, 200 + side * 20 + i)
      } else {
        hedge(fill, at, y, deep, piece * 0.7, u)
        fill(G.hedge[2], at, y + piece * 0.7, deep, piece * 0.3)
        fill(G.tree[2], at, y + piece - u * 2, deep, u * 2)
      }
    }
  }
}

export const pixel = ({ stage }: WorldLayout) => Math.max(2, Math.round(stage.height / 90))

export function drawGarden(
  ctx: CanvasRenderingContext2D,
  layout: WorldLayout,
  width: number,
  height: number,
): void {
  const fill = filler(ctx)
  const ground = terrace(layout)
  const u = pixel(layout)
  drawSky(fill, ctx, width, ground, u)
  drawTrees(fill, width, ground, u)
  drawUpperGarden(fill, layout, width, u)
  // cypresses in pairs, mirrored about the rotunda, rising from the side terraces
  const foot = ground - layout.stage.height * 0.19
  for (const [i, [share, tall]] of [
    [0.04, 0.98],
    [0.135, 0.72],
    [0.225, 0.56],
  ].entries()) {
    for (const x of [share, 1 - share]) cypress(fill, width * x, foot, foot * tall, u, i * 50)
  }
  drawTerrace(fill, layout, width, height, u)
  drawBorders(fill, layout, width, u)
  drawPavilion(fill, layout, u)
  drawFountain(fill, layout, u)
}
