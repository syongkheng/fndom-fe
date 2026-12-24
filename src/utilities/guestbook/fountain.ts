/** Original pixel art: the tiered stone fountain, and the water moving in it. */
import type { Brush } from './paint'
import { P } from './palette'

export interface Pool {
  cx: number
  cy: number
  rx: number
  ry: number
}

/** Where the two bowls sit above the pool, and how wide each is. */
function bowls({ cy, rx, ry }: Pool) {
  return [
    { y: Math.round(cy - rx * 0.46), rx: rx * 0.45, ry: ry * 0.3 },
    { y: Math.round(cy - rx * 0.74), rx: rx * 0.24, ry: ry * 0.18 },
  ]
}

function bowl(b: Brush, cx: number, at: { y: number; rx: number; ry: number }): void {
  const [lit, light, , shade, deep] = P.stone
  b.oval(deep, cx, at.y + 4, at.rx * 0.8, at.ry + 1)
  b.oval(shade, cx, at.y + 2, at.rx, at.ry + 1)
  b.oval(lit, cx, at.y, at.rx, at.ry)
  b.oval(light, cx + 1, at.y, at.rx - 1, at.ry - 0.5)
  b.oval(P.water[2], cx, at.y, at.rx - 2, at.ry - 1)
  b.rect(P.water[0], cx - at.rx * 0.5, at.y - 1, at.rx * 0.45, 1)
}

export function fountainArt(b: Brush, pool: Pool): void {
  const { cx, cy, rx, ry } = pool
  const [lit, light, mid, shade, deep] = P.stone
  const wall = Math.max(4, Math.round(rx * 0.17))
  b.oval(P.shadow, cx + 4, cy + wall + 1, rx + 2, ry)
  // the basin's outer wall, rounding away to the sides
  for (let x = -rx; x < rx; x++) {
    const edge = Math.round(ry * Math.sqrt(1 - ((x + 0.5) / rx) ** 2))
    const share = x / rx
    const tone = share < -0.55 ? mid : share < 0.15 ? light : share < 0.62 ? mid : shade
    b.rect(tone, cx + x, cy, 1, edge + wall)
    b.dot(deep, cx + x, cy + edge + wall - 1)
    b.dot(lit, cx + x, cy + edge + 1)
    if ((x + rx) % 10 === 5) b.rect(shade, cx + x, cy + edge + 2, 1, wall - 3)
  }
  b.oval(lit, cx, cy, rx, ry)
  b.oval(light, cx + 1, cy + 1, rx - 1, ry - 1)
  b.oval(deep, cx, cy, rx - 4, ry - 3)
  b.oval(P.water[3], cx, cy + 1, rx - 5, ry - 4)
  b.oval(P.water[2], cx - 3, cy + 2, rx - 9, ry - 6)
  b.oval(P.water[4], cx + rx * 0.3, cy + ry * 0.12, rx * 0.3, ry * 0.28)
  for (const [dx, dy] of [
    [-0.55, -0.15],
    [-0.3, 0.45],
    [0.45, 0.35],
    [0.1, -0.4],
  ]) {
    b.rect(P.water[1], cx + rx * dx, cy + ry * dy, 5, 1)
  }
  // lily pads
  for (const [dx, dy] of [
    [-0.6, 0.18],
    [-0.45, 0.34],
    [0.56, -0.12],
  ]) {
    b.oval(P.hedge[2], cx + rx * dx, cy + ry * dy, 3, 2)
    b.dot(P.rose[1], cx + rx * dx, cy + ry * dy - 1)
  }

  const [lower, upper] = bowls(pool)
  b.rect(deep, cx - 7, cy, 14, 3)
  b.rect(mid, cx - 6, cy - 3, 12, 3)
  b.rect(lit, cx - 6, cy - 3, 12, 1)
  // a tiny pool has no room for a stem
  const stem = Math.max(0, cy - lower.y - 7)
  b.rect(mid, cx - 2, lower.y + 4, 5, stem)
  b.rect(lit, cx - 2, lower.y + 4, 1, stem)
  const knop = Math.round((lower.y + cy) / 2) + 1
  b.oval(shade, cx + 0.5, knop + 1, 5, 3)
  b.oval(light, cx + 0.5, knop, 5, 3)
  bowl(b, cx, lower)
  const neck = Math.max(0, lower.y - upper.y - 2)
  b.rect(mid, cx - 1, upper.y + 2, 3, neck)
  b.rect(lit, cx - 1, upper.y + 2, 1, neck)
  bowl(b, cx, upper)
  b.rect(mid, cx - 1, upper.y - rx * 0.12, 2, rx * 0.12)
  b.oval(lit, cx, upper.y - rx * 0.13, 3, 3)
  // thin sheets of water off each rim
  for (const side of [-1, 1]) {
    for (let y = lower.y + 2; y < cy + ry * 0.2; y++) {
      const out = lower.rx - 1 + ((y - lower.y) / (cy - lower.y)) * 4
      b.dot('rgba(234, 247, 234, 0.55)', cx + side * out, y)
    }
    for (let y = upper.y + 1; y < lower.y; y++) {
      b.dot('rgba(234, 247, 234, 0.55)', cx + side * (upper.rx - 1), y)
    }
  }
}

/** Drops falling from the bowls and glints on the pool; `u` is screen pixels to an art pixel. */
export function drawWater(
  ctx: CanvasRenderingContext2D,
  pool: Pool,
  u: number,
  timeMs: number,
): void {
  const { cx, cy, rx, ry } = pool
  const [lower, upper] = bowls(pool)
  const dot = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x) * u, Math.round(y) * u, w * u, h * u)
  }
  for (let i = 0; i < 16; i++) {
    const side = i % 2 ? 1 : -1
    const fall = (timeMs / 850 + i / 16) % 1
    const x = cx + side * (lower.rx - 1 + fall * (3 + (i % 3)))
    dot(P.water[0], x, lower.y + 2 + fall * fall * (cy - lower.y), 1, 2)
    if (i < 8) {
      const high = (timeMs / 600 + i / 8) % 1
      dot(P.water[0], cx + side * (upper.rx - 1), upper.y + high * (lower.y - upper.y - 2), 1, 2)
    }
  }
  // spray where the water lands, and light moving on the pool
  for (let i = 0; i < 8; i++) {
    const beat = Math.floor(timeMs / 140) + i * 5
    const side = i % 2 ? 1 : -1
    dot(P.water[0], cx + side * (lower.rx + 1 + (beat % 6)), cy + 1 - (beat % 3), 1, 1)
  }
  for (let i = 0; i < 4; i++) {
    const beat = Math.floor(timeMs / 500) + i * 7
    const x = cx + ((((beat * 37) % 100) - 50) / 100) * rx * 1.3
    dot(P.water[1], x, cy + ((((beat * 53) % 60) - 20) / 100) * ry, 3, 1)
  }
}
