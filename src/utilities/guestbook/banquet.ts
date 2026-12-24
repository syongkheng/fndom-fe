/**
 * Original pixel art for the reception: the cake and the champagne tower either side of the rotunda,
 * and the lanterns that line the aisle. All still, so painted once with the garden.
 */
import { rose } from './flora'
import { brush, type Brush } from './paint'
import { P } from './palette'

/** A small round table under a long cloth, its top at `top`. */
function stand(b: Brush, cx: number, top: number, bottom: number): void {
  const [lit, plain, shade, deep] = P.ivory
  b.oval(P.shadow, cx + 2, bottom, 18, 4)
  for (let x = -15; x < 15; x++) {
    const fold = (x + 15) % 6
    const tone = fold === 5 ? deep : fold > 2 || x > 8 ? shade : plain
    b.rect(tone, cx + x, top, 1, bottom - top)
    b.dot(P.gold[1], cx + x, bottom - 3)
    b.dot(deep, cx + x, bottom - 1)
  }
  b.oval(plain, cx, top, 15, 3)
  b.oval(lit, cx - 1, top - 1, 13, 2)
  // a swag of greenery and roses round the edge
  for (let x = -14, i = 0; x <= 12; x += 3, i++) {
    const sag = Math.round(Math.sin(((x + 14) / 28) * Math.PI * 2) ** 2 * 3)
    b.rect(P.leaf[i % 2 ? 1 : 2], cx + x, top + 3 + sag, 3, 2)
    if (i % 2 === 0) rose(b, i % 4 ? P.rose : P.ivory, cx + x + 1, top + 3 + sag, 1)
  }
}

/** One iced tier, `wide` across, standing on `bottom`. */
function tier(b: Brush, cx: number, bottom: number, wide: number, high: number): void {
  const x = cx - Math.floor(wide / 2)
  b.rect('#f7ecdc', x, bottom - high, wide, high)
  b.rect('#fffdf7', x, bottom - high, Math.round(wide * 0.4), high)
  b.rect('#ddcab6', x + wide - 3, bottom - high, 3, high)
  b.rect('#fffdf7', x, bottom - high - 1, wide, 1)
  // drips of icing and a line of piped pearls
  for (let i = 1; i < wide - 1; i += 3) b.rect('#fffdf7', x + i, bottom - high, 2, 1 + (i % 2))
  for (let i = 0; i < wide; i += 2) b.dot(P.rose[1], x + i, bottom - 2)
  b.rect('#c9b29c', x, bottom - 1, wide, 1)
}

/** Three tiers on a gilt stand, flowers tumbling down one side, a heart on top. */
export function cakeTable(b: Brush, cx: number, bottom: number): void {
  const top = bottom - 15
  stand(b, cx, top, bottom)
  const [lit, plain, shade] = P.gold
  b.rect(shade, cx - 2, top - 3, 4, 3)
  b.rect(shade, cx - 5, top - 1, 10, 1)
  b.rect(plain, cx - 12, top - 5, 24, 2)
  b.rect(lit, cx - 12, top - 5, 24, 1)
  tier(b, cx, top - 5, 20, 7)
  tier(b, cx, top - 13, 14, 6)
  tier(b, cx, top - 20, 9, 5)
  for (const [dx, dy, tone, size] of [
    [3, -26, P.rose, 1],
    [5, -23, P.ivory, 1],
    [4, -19, P.peach, 2],
    [7, -16, P.rose, 1],
    [6, -12, P.ivory, 2],
    [9, -8, P.rose, 2],
    [-8, -6, P.peach, 1],
  ] as const) {
    b.rect(P.leaf[2], cx + dx - 2, top + dy + 1, 4, 2)
    rose(b, tone, cx + dx, top + dy, size)
  }
  // the topper: two lobes and a point
  const y = top - 33
  b.rect(P.rose[2], cx - 3, y, 2, 1)
  b.rect(P.rose[2], cx + 1, y, 2, 1)
  b.rect(P.rose[2], cx - 4, y + 1, 8, 2)
  b.rect(P.rose[2], cx - 3, y + 3, 6, 1)
  b.rect(P.rose[2], cx - 2, y + 4, 4, 1)
  b.rect(P.rose[2], cx - 1, y + 5, 2, 1)
  b.rect(P.rose[0], cx - 3, y + 1, 2, 1)
  b.rect(shade, cx, y + 6, 1, 2)
}

/** A coupe of champagne, its rim at `y`. */
function coupe(b: Brush, x: number, y: number): void {
  const glass = '#eef8f3'
  b.rect(glass, x - 3, y, 6, 1)
  b.dot(glass, x - 3, y + 1)
  b.dot(glass, x + 2, y + 1)
  b.rect('#f9df8c', x - 2, y + 1, 4, 1)
  b.dot('#fff7d4', x - 2, y + 1)
  b.rect('#e2b85a', x - 2, y + 2, 4, 1)
  b.rect('#c99c45', x, y + 2, 2, 1)
  b.rect(glass, x - 1, y + 3, 2, 1)
  b.rect('#cfe6dd', x - 1, y + 4, 1, 1)
  b.rect(glass, x - 2, y + 5, 4, 1)
}

/** Coupes stacked four, three, two, one, with the bottle on ice beside. */
export function champagneTower(b: Brush, cx: number, bottom: number): void {
  const top = bottom - 15
  stand(b, cx, top, bottom)
  for (let row = 0; row < 4; row++) {
    const count = 4 - row
    for (let i = 0; i < count; i++) {
      coupe(b, cx + Math.round((i - (count - 1) / 2) * 7), top - 6 - row * 6)
    }
  }
}

/** A bottle leaning in its bucket, standing on `bottom`. */
export function iceBucket(b: Brush, cx: number, bottom: number): void {
  const [lit, light, mid, shade, deep] = P.stone
  b.oval(P.shadow, cx + 1, bottom, 8, 2)
  b.rect('#2f5b45', cx - 1, bottom - 20, 4, 9)
  b.rect('#4d8262', cx - 1, bottom - 20, 1, 9)
  b.rect('#2f5b45', cx, bottom - 24, 2, 4)
  b.rect(P.gold[1], cx, bottom - 25, 2, 3)
  b.rect(mid, cx - 5, bottom - 12, 10, 11)
  b.rect(lit, cx - 6, bottom - 13, 12, 2)
  b.rect(light, cx - 5, bottom - 11, 3, 10)
  b.rect(shade, cx + 2, bottom - 11, 3, 10)
  b.rect(deep, cx - 4, bottom - 1, 8, 1)
}

let standing: HTMLCanvasElement | null = null

/** A lantern on its own, to stamp among the guests: 11×15, its foot at (5, 13). */
export function lanternArt(): HTMLCanvasElement | null {
  if (standing) return standing
  const canvas = document.createElement('canvas')
  canvas.width = 11
  canvas.height = 15
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  lantern(brush(ctx), 5, 13)
  standing = canvas
  return canvas
}

/** A candle lantern standing on `bottom`; its flame is 4 above. */
export function lantern(b: Brush, x: number, bottom: number): void {
  const iron = '#3b3230'
  b.oval(P.shadow, x + 1, bottom, 4, 1.5)
  b.rect(iron, x - 3, bottom - 1, 7, 1)
  b.rect(iron, x - 2, bottom - 7, 1, 6)
  b.rect(iron, x + 2, bottom - 7, 1, 6)
  b.rect('#f7c873', x - 1, bottom - 7, 3, 6)
  b.rect('#fff0bd', x - 1, bottom - 6, 1, 4)
  b.rect('#fffbe8', x, bottom - 4, 1, 2)
  b.rect(iron, x - 3, bottom - 8, 7, 1)
  b.rect(iron, x - 2, bottom - 9, 5, 1)
  b.rect(P.gold[2], x, bottom - 11, 1, 2)
}
