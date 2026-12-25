/** Original pixel art: the white rotunda the couple stand in, dressed for the day. */
import { champagneTower, iceBucket } from './banquet'
import { bush, rose } from './flora'
import { noise, type Brush } from './paint'
import { P } from './palette'
import { carpet, steps } from './stonework'
import type { Area } from './world'

/** Where the cake and the champagne tower stand, either side of the rotunda: their feet, art pixels. */
export function banquetSpots({ x, y, width, height }: Area) {
  const cx = Math.round(x + width / 2)
  const beside = Math.round(width / 2) + 18
  const foot = Math.round(y + height) + 7
  return { cake: { x: cx + beside, y: foot }, tower: { x: cx - beside, y: foot } }
}

/** Fairy lights strung under the roof, in art pixels: none where they would twinkle on a face. */
export const pavilionLights = ({ x, y, width }: Area) =>
  Array.from({ length: 13 }, (_, i) => ({
    x: Math.round(x + (width * (i + 1)) / 14),
    y: Math.round(y) + 11 + (i % 2) * 3,
  })).filter((light) => Math.abs(light.x - x - width / 2) > 28)

/** A fluted column with a stepped capital and base. */
function column(b: Brush, cx: number, top: number, bottom: number, width: number): void {
  const [lit, light, mid, shade, deep] = P.stone
  const x = Math.round(cx - width / 2)
  b.rect(mid, x, top, width, bottom - top)
  b.rect(lit, x, top, 2, bottom - top)
  b.rect(light, x + 2, top, width - 4, bottom - top)
  b.rect(shade, x + width - 2, top, 2, bottom - top)
  for (let at = x + 3; at < x + width - 2; at += 2) b.rect(mid, at, top + 3, 1, bottom - top - 6)
  b.rect(lit, x - 2, top, width + 4, 2)
  b.rect(shade, x - 1, top + 2, width + 2, 1)
  b.rect(light, x - 1, bottom - 3, width + 2, 2)
  b.rect(deep, x - 2, bottom - 1, width + 4, 1)
}

/** A curtain tied back against a column. */
function drape(b: Brush, x: number, top: number, bottom: number, side: number): void {
  const [lit, plain, shade] = P.ivory
  const tie = top + Math.round((bottom - top) * 0.62)
  for (let y = top; y < bottom; y++) {
    const w =
      y < tie
        ? Math.round(13 - (9 * (y - top)) / (tie - top))
        : Math.round(4 + (5 * (y - tie)) / (bottom - tie))
    const left = side < 0 ? x : x - w
    b.rect(plain, left, y, w, 1)
    b.rect(lit, side < 0 ? left : left + w - 2, y, 2, 1)
    b.rect(shade, left + Math.round(w * 0.6), y, 1, 1)
  }
  b.rect(P.gold[1], side < 0 ? x : x - 5, tie, 5, 2)
}

export function pavilion(b: Brush, box: Area, ground: number, stageHeight: number): void {
  const [lit, light, mid, shade, deep] = P.stone
  const half = Math.round(box.width / 2)
  const cx = Math.round(box.x + box.width / 2)
  const top = Math.round(box.y)
  const deck = Math.round(box.y + box.height)
  const tall = deck - top

  // a wall of dark leaves with a warm light in it, so the couple stand out
  bush(b, P.forest.slice(1), cx, top + tall * 0.62, half * 0.94, tall * 0.62, 11)
  for (const share of [0.62, 0.45, 0.3]) {
    b.oval('rgba(255, 224, 150, 0.12)', cx, top + tall * 0.58, half * share, tall * share)
  }
  // the floor they stand on, and the carpet's end across it
  b.rect(shade, cx - half * 0.96, deck - 12, half * 1.92, 1)
  b.rect(mid, cx - half * 0.96, deck - 11, half * 1.92, 11)
  b.rect(light, cx - half * 0.96, deck - 7, half * 1.92, 7)
  carpet(b, cx, deck - 11, deck)
  for (const side of [-1, 1]) {
    column(b, cx + side * half * 0.6, top + 5, deck, 5)
    drape(b, Math.round(cx + side * half * 0.88), top + 6, deck - 1, side)
    column(b, cx + side * half * 0.92, top + 5, deck, 8)
  }

  // cornice, frieze and dentils
  const roof = (color: string, over: number, y: number, h: number) =>
    b.rect(color, cx - half - over, y, (half + over) * 2, h)
  roof(lit, 6, top - 1, 1)
  roof(light, 6, top, 2)
  roof(shade, 5, top + 2, 1)
  roof(mid, 2, top + 3, 3)
  for (let x = cx - half; x < cx + half - 2; x += 5) b.rect(deep, x, top + 3, 3, 1)
  roof(shade, 2, top + 6, 1)

  // the dome, ribbed and lit from the left, with a gilt finial
  const rise = Math.max(6, Math.round(stageHeight * 0.12))
  for (let i = 0; i < rise; i++) {
    const y = top - 1 - rise + i
    const w = Math.round(half * Math.sqrt(1 - (1 - (i + 1) / (rise + 1)) ** 2))
    b.rect(mid, cx - w, y, w * 2, 1)
    b.rect(light, cx - w, y, w * 1.15, 1)
    b.rect(lit, cx - w * 0.82, y, w * 0.42, 1)
    b.rect(shade, cx + w * 0.62, y, w * 0.38, 1)
    for (const rib of [-0.56, -0.2, 0.2, 0.56]) b.dot(shade, cx + w * rib, y)
    b.dot(deep, cx + w - 1, y)
  }
  b.rect(shade, cx - 6, top - rise - 3, 12, 2)
  b.rect(light, cx - 5, top - rise - 5, 10, 2)
  b.rect(P.gold[1], cx - 1, top - rise - 8, 2, 3)
  b.oval(P.gold[0], cx, top - rise - 8, 2, 2)

  // a garland scalloped along the frieze
  for (let x = -half + 2, i = 0; x <= half - 2; x += 4, i++) {
    const sag = Math.round(Math.sin(((x + half) / (half * 2)) * Math.PI * 4) ** 2 * 5)
    bush(b, P.leaf, cx + x, top + 6 + sag, 4, 3, 100 + i)
    if (i % 3 === 1) {
      rose(b, noise(i, 2) ? P.ivory : P.rose, cx + x, top + 6 + sag, i % 2 ? 2 : 1)
    }
  }
  // roses climbing the outer columns
  for (const [s, side] of [-1, 1].entries()) {
    const x = cx + side * half * 0.92
    for (let y = top + 11, i = 0; y < deck - 8; y += 5, i++) {
      const lean = i % 2 ? 3 : -3
      bush(b, P.leaf.slice(1), x + lean, y, 3, 3, 140 + s * 20 + i)
      if (i % 2 === 0) rose(b, i % 4 ? P.rose : P.ivory, x + lean, y, 1)
    }
  }
  for (const { x, y } of pavilionLights(box)) {
    b.rect(P.gold[1], x, y, 2, 2)
    b.dot(P.gold[0], x, y)
  }

  // a broad plinth and steps down to the walk, with the reception laid out either side
  steps(b, cx, deck, ground + 2, half * 1.08, half * 1.34, 4)
  carpet(b, cx, deck, ground + 2, 4)
  const { tower } = banquetSpots(box)
  champagneTower(b, tower.x, tower.y)
  iceBucket(b, tower.x - 22, tower.y + 1)
}
