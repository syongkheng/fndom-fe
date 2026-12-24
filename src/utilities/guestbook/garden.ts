/**
 * The garden behind the wall, in original pixel art: a late-afternoon sky, woodland and cypresses, a
 * white rotunda at the head of wide steps, lawns either side of a paved walk with a fountain and an
 * aisle runner, balustrades, clipped hedges and roses. It is all still, so it is painted once.
 */
import { bush, cypress, hedge, roseBush, tuft } from './flora'
import { fountainArt, type Pool } from './fountain'
import { noise, type Brush } from './paint'
import { P } from './palette'
import { pavilion } from './pavilion'
import { balustrade, paving, pedestal, urn } from './stonework'
import { fountain, SIDE, type Area, type WorldLayout } from './world'

/** One art pixel, in screen pixels, so the scene looks the same on any size of wall. */
export const pixel = ({ stage }: WorldLayout) => Math.max(2, Math.round(stage.height / 90))

/** A box in screen pixels, in art pixels. */
export const toArt = ({ x, y, width, height }: Area, u: number): Area => ({
  x: Math.round(x / u),
  y: Math.round(y / u),
  width: Math.round(width / u),
  height: Math.round(height / u),
})

export function poolArt(layout: WorldLayout): Pool {
  const u = pixel(layout)
  const { cx, cy, rx, ry } = fountain(layout)
  return {
    cx: Math.round(cx / u),
    cy: Math.round(cy / u),
    rx: Math.round(rx / u),
    ry: Math.round(ry / u),
  }
}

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

/** A 4×4 ordered dither, the pixel-art way of fading one colour into the next. */
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]

function sky(b: Brush, width: number, ground: number): void {
  const last = P.sky.length - 1
  for (let y = 0; y < ground; y++) {
    const at = Math.min(last - 0.001, (y / (ground * 0.7)) * last)
    const i = Math.floor(at)
    b.rect(P.sky[i], 0, y, width, 1)
    // flat bands, dithered only where one hands over to the next
    const share = Math.max(0, Math.min(1, (at - i - 0.3) / 0.7)) * 16
    for (let k = 0; k < 4; k++) {
      if (BAYER[(y % 4) * 4 + k] >= share) continue
      for (let x = k; x < width; x += 4) b.dot(P.sky[i + 1], x, y)
    }
  }
}

/** A heap of cumulus, flat underneath, each lighter tone nudged towards the sun. */
function cloud(b: Brush, cx: number, base: number, r: number): void {
  const puffs: [number, number, number][] = [
    [-1.7, -0.2, 0.55],
    [-0.85, -0.5, 0.85],
    [0.15, -0.8, 1.05],
    [1.1, -0.45, 0.8],
    [1.85, -0.18, 0.5],
    [0, -0.2, 0.9],
  ]
  const layers: [string, number, number][] = [
    [P.cloud[3], 0, 1],
    [P.cloud[2], -1, 0.92],
    [P.cloud[1], -2, 0.76],
    [P.cloud[0], -3, 0.48],
  ]
  for (const [color, lift, size] of layers) {
    for (const [dx, dy, puff] of puffs) {
      const radius = r * puff * size
      b.oval(color, cx + dx * r + lift, base + dy * r + lift, radius, radius * 0.8, base)
    }
  }
}

/** Two depths of trees, a little lower in the middle so the sky opens behind the title. */
function woodland(b: Brush, width: number, ground: number): void {
  const r = Math.max(7, Math.round(ground * 0.17))
  const rows = [
    { tones: P.mist, at: 0.42, dip: 0.08, seed: 60 },
    { tones: P.forest, at: 0.58, dip: 0.09, seed: 160 },
    // undergrowth, so no bare patch shows beside the rotunda
    { tones: P.forest, at: 0.85, dip: 0.03, seed: 260 },
  ]
  for (const { tones, at, dip, seed } of rows) {
    for (let x = 0, i = seed; x < width + r; x += r * 1.1, i++) {
      const middle = Math.max(0, 1 - Math.abs(x / width - 0.5) * 3)
      const size = r * (0.74 + noise(i, 9) / 16)
      const y = ground * (at + middle * dip) + noise(i + 3, 9) - 4
      b.rect(tones[4], x - size, y, size * 2, ground - y)
      bush(b, tones, x, y, size, size * 0.92, i)
    }
  }
}

/** Cypresses in pairs, mirrored about the rotunda, rising from the side terraces. */
function cypresses(b: Brush, width: number, ground: number, stageHeight: number): void {
  const foot = ground - Math.round(stageHeight * 0.19)
  for (const [i, [share, tall]] of [
    [0.045, 1],
    [0.14, 0.82],
    [0.232, 0.7],
  ].entries()) {
    const height = Math.round(foot * tall * 0.97)
    for (const [s, x] of [share, 1 - share].entries()) {
      const half = Math.max(3, Math.round(height * 0.12))
      cypress(b, Math.round(width * x), foot, height, half, i * 50 + s * 17)
    }
  }
}

/** The raised side terraces, reaching in to the rotunda: roses over a balustrade, and an urn. */
function terraces(b: Brush, width: number, ground: number, stage: Area, house: Area): void {
  const high = Math.round(stage.height * 0.2)
  const clear = Math.round(house.width * 0.16)
  for (const side of [0, 1]) {
    const from = side ? house.x + house.width + clear : 0
    const to = side ? width : house.x - clear
    hedge(b, from, ground - high * 1.8, to - from, Math.round(high * 0.9), 30 + side)
    for (let x = from + high * 0.6, i = 0; x < to - high * 0.4; x += high * 1.25, i++) {
      roseBush(b, x, ground - high - 2, high * 0.55, high * 0.42, 40 + side * 30 + i)
    }
    balustrade(b, from, ground - high, to - from, high)
    const post = side ? from + 7 : to - 7
    const rise = Math.round(high * 1.35)
    pedestal(b, post, ground, 11, rise)
    urn(b, post, ground - rise - 1, 90 + side)
  }
}

/** A striped, daisied lawn inside a stone kerb. */
function lawn(b: Brush, x: number, y: number, width: number, height: number, seed: number) {
  const [lit, plain, base, shade, deep] = P.lawn
  b.rect(P.shadow, x - 1, y + height + 3, width + 6, 2)
  b.rect(P.stone[1], x - 3, y - 3, width + 6, height + 6)
  b.rect(P.stone[0], x - 3, y - 3, width + 6, 1)
  b.rect(P.stone[4], x - 3, y + height + 2, width + 6, 1)
  b.rect(base, x, y, width, height)
  // mown in squares
  const square = 22
  for (let row = 0; row * square < height; row++) {
    for (let col = row % 2; col * square < width; col += 2) {
      const w = Math.min(square, width - col * square)
      b.rect(plain, x + col * square, y + row * square, w, Math.min(square, height - row * square))
    }
  }
  for (let i = 0; i < (width * height) / 70; i++) {
    const at = seed * 9001 + i * 3
    const gx = x + 1 + noise(at, Math.max(1, width - 4))
    const gy = y + 1 + noise(at + 1, Math.max(1, height - 4))
    tuft(b, noise(at + 2, 3) ? shade : lit, gx, gy)
    if (i % 17 === 0) {
      b.rect(noise(at, 2) ? P.ivory[0] : P.rose[1], gx, gy - 1, 2, 1)
      b.dot(P.gold[1], gx, gy)
    }
  }
  b.rect(shade, x, y, width, 3)
  b.rect(deep, x, y, width, 1)
  b.rect(shade, x, y, 2, height)
}

/** The round court the fountain stands in, ringed with setts and little flower beds. */
function court(b: Brush, { cx, cy, rx, ry }: Pool): void {
  const [slabLit, slab, joint, darker] = P.paving
  b.oval(P.shadow, cx + 2, cy + 4, rx * 1.55, ry * 1.8)
  b.oval(P.stone[3], cx, cy + 2, rx * 1.52, ry * 1.76)
  b.oval(P.stone[0], cx, cy, rx * 1.52, ry * 1.74)
  b.oval(slab, cx, cy + 1, rx * 1.44, ry * 1.62)
  b.oval(joint, cx, cy + 1, rx * 1.26, ry * 1.38)
  b.oval(darker, cx, cy + 1, rx * 1.2, ry * 1.3)
  for (let i = 0; i < 24; i++) {
    const angle = (i / 24) * Math.PI * 2
    for (let share = 1.28; share < 1.42; share += 0.03) {
      b.dot(joint, cx + Math.cos(angle) * rx * share, cy + Math.sin(angle) * ry * share * 1.12)
    }
  }
  b.oval(slabLit, cx, cy + 1, rx * 1.08, ry * 1.14)
  for (const [i, [dx, dy]] of [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ].entries()) {
    roseBush(b, cx + dx * rx * 1.2, cy + dy * ry * 1.12, 7, 4, 800 + i)
  }
}

/** The ivory runner the couple walked in on, petals strewn along its edges. */
function aisle(b: Brush, middle: number, from: number, to: number): void {
  const half = 13
  const long = Math.max(1, Math.round(to - from))
  b.rect(P.shadow, middle - half + 2, from, half * 2 + 1, long)
  b.rect('#b48a7a', middle - half - 1, from, half * 2 + 2, long)
  b.rect('#e3c3b2', middle - half, from, half * 2, long)
  b.rect('#ecd2c2', middle - half + 4, from, 7, long)
  for (const x of [middle - half + 2, middle + half - 3]) b.rect(P.gold[1], x, from, 1, long)
  for (let i = 0; i < long / 1.5; i++) {
    const side = i % 2 ? 1 : -1
    const x = middle + side * (half - 2 + noise(i * 3 + long, 6))
    const y = from + noise(i * 5 + long, long)
    b.rect(noise(i, 3) ? P.rose[2] : P.ivory[0], x, y, 2, 1)
  }
}

interface Ground {
  width: number
  height: number
  ground: number
  edge: number
  door: number
  pool: Pool
}

/** Everything underfoot: flagstones, two lawns with rose beds at their head, court and aisle. */
function floorPlane(b: Brush, { width, height, ground, edge, door, pool }: Ground): void {
  const middle = Math.round(width / 2)
  paving(b, 0, ground, width, height - ground)
  const walk = Math.round(pool.rx * 1.22)
  const top = ground + 16
  const bottom = door - 5
  for (const side of [0, 1]) {
    const x = side ? middle + walk : edge + 4
    const w = (side ? width - edge - 4 : middle - walk) - x
    lawn(b, x, top, w, bottom - top, side)
    hedge(b, x - 3, ground + 3, w + 6, 8, 70 + side)
    for (let at = x + 12, i = 0; at < x + w - 8; at += 27, i++) {
      roseBush(b, at, ground + 5, 8, 5, 700 + side * 40 + i)
    }
  }
  aisle(b, middle, ground + 1, pool.cy - pool.ry * 1.5)
  aisle(b, middle, pool.cy + pool.ry * 1.6, door + 14)
  court(b, pool)
}

/** Down both sides: hedge, balustrade and rose beds in turn, with urns on the inner edge. */
function borders(b: Brush, width: number, ground: number, door: number, edge: number) {
  const pieces = Math.max(2, Math.round((door - ground) / 62))
  const piece = (door - ground) / pieces
  for (const side of [0, 1]) {
    const at = side ? width - edge - 3 : 0
    b.rect(P.hedge[4], at, ground, edge + 3, door - ground)
    for (let i = 0; i < pieces; i++) {
      const y = Math.round(ground + piece * i)
      hedge(b, at, y + 2, edge + 3, Math.round(piece * 0.42), 200 + side * 20 + i)
      balustrade(b, at, y + Math.round(piece * 0.46), edge + 3, Math.round(piece * 0.32))
      roseBush(b, at + edge * 0.5, y + piece * 0.86, edge * 0.52, piece * 0.15, 300 + side * 20 + i)
      if (i % 2) continue
      const x = side ? width - edge - 1 : edge + 1
      const rise = Math.round(piece * 0.34)
      pedestal(b, x, y + Math.round(piece * 0.8), 9, rise)
      urn(b, x, y + Math.round(piece * 0.8) - rise - 1, 400 + side * 20 + i)
    }
  }
}

export function paintGarden(b: Brush, layout: WorldLayout, width: number, height: number) {
  const u = pixel(layout)
  const stage = toArt(layout.stage, u)
  const ground = Math.round(layout.floor.y / u)
  const edge = Math.round((layout.floor.x + layout.floor.width * SIDE) / u)
  const door = Math.round(layout.entrance.y / u)
  const pool = poolArt(layout)
  const house = toArt(pavilionBox(layout), u)

  sky(b, width, ground)
  for (const [x, y, r] of [
    [0.1, 0.4, 0.15],
    [0.3, 0.3, 0.12],
    [0.68, 0.33, 0.14],
    [0.89, 0.42, 0.11],
  ]) {
    cloud(b, width * x, Math.round(ground * y), Math.max(5, ground * r))
  }
  woodland(b, width, ground)
  cypresses(b, width, ground, stage.height)
  terraces(b, width, ground, stage, house)
  floorPlane(b, { width, height, ground, edge, door, pool })
  borders(b, width, ground, door, edge)
  pavilion(b, house, ground, stage.height)
  fountainArt(b, pool)
}
