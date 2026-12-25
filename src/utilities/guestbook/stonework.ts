/** Original pixel-art stone: balustrades, pedestals, urns, steps and paving, and the carpet on it. */
import { roseBush } from './flora'
import { noise, type Brush } from './paint'
import { P } from './palette'
import { CARPET } from './world'

/** One turned post, five pixels wide: cap, neck, swelling belly and foot. A very short one is plain. */
function baluster(b: Brush, x: number, y: number, height: number): void {
  const [lit, light, mid, shade] = P.stone
  if (height < 5) return b.rect(light, x + 1, y, 3, height)
  const belly = y + Math.round(height * 0.42)
  b.rect(light, x, y, 5, 1)
  b.rect(mid, x + 1, y + 1, 3, 1)
  b.rect(mid, x + 1.5, y + 2, 2, belly - y - 2)
  b.rect(light, x, belly, 5, y + height - belly - 2)
  b.rect(lit, x, belly, 1, y + height - belly - 2)
  b.rect(shade, x + 3, belly, 2, y + height - belly - 2)
  b.rect(shade, x + 1, y + height - 2, 3, 1)
  b.rect(mid, x, y + height - 1, 5, 1)
}

/** A moulded rail on turned posts, with deep shade between them. */
export function balustrade(b: Brush, x: number, y: number, width: number, height: number): void {
  const [lit, light, mid, shade, deep] = P.stone
  const rail = Math.max(3, Math.round(height * 0.2))
  const base = Math.max(2, Math.round(height * 0.14))
  b.rect(P.shadow, x + 2, y + height, width, 2)
  b.rect(P.gap, x, y + rail, width, height - rail - base)
  for (let at = x + 2; at + 5 <= x + width - 1; at += 7) {
    baluster(b, at, y + rail, height - rail - base)
  }
  b.rect(lit, x, y, width, 1)
  b.rect(light, x, y + 1, width, rail - 2)
  b.rect(shade, x, y + rail - 1, width, 1)
  b.rect(light, x, y + height - base, width, 1)
  b.rect(mid, x, y + height - base + 1, width, base - 1)
  b.rect(deep, x, y + height - 1, width, 1)
}

/** A square stone post with a cap, a foot and a sunk panel. */
export function pedestal(
  b: Brush,
  cx: number,
  bottom: number,
  width: number,
  height: number,
): void {
  const [lit, light, mid, shade, deep] = P.stone
  const x = Math.round(cx - width / 2)
  const top = bottom - height
  b.rect(P.shadow, x + 3, bottom - 2, width, 4)
  b.rect(mid, x, top, width, height)
  b.rect(light, x, top, width * 0.4, height)
  b.rect(shade, x + width - 3, top, 3, height)
  if (height > 12 && width > 7) {
    b.rect(shade, x + 2, top + 6, width - 5, height - 11)
    b.rect(light, x + 3, top + 7, width - 6, height - 12)
  }
  b.rect(lit, x - 1, top - 1, width + 2, 1)
  b.rect(light, x - 1, top, width + 2, 2)
  b.rect(deep, x - 1, top + 2, width + 2, 1)
  b.rect(light, x - 1, bottom - 3, width + 2, 2)
  b.rect(deep, x - 1, bottom - 1, width + 2, 1)
}

/** A stone urn brimming with roses, standing on `bottom`. */
export function urn(b: Brush, cx: number, bottom: number, seed: number): void {
  const [lit, light, mid, shade] = P.stone
  const row = (color: string, half: number, y: number, h: number) =>
    b.rect(color, cx - half, y, half * 2, h)
  row(mid, 4, bottom - 2, 2)
  row(shade, 2, bottom - 4, 2)
  row(mid, 4, bottom - 6, 2)
  row(light, 6, bottom - 9, 3)
  row(mid, 7, bottom - 10, 1)
  row(lit, 7, bottom - 11, 1)
  b.rect(lit, cx - 5, bottom - 9, 2, 3)
  b.rect(shade, cx + 3, bottom - 9, 3, 3)
  roseBush(b, cx, bottom - 16, 10, 7, seed)
}

/** Steps coming down from `top` to `bottom`, widening from `narrow` to `wide` either side. */
export function steps(
  b: Brush,
  cx: number,
  top: number,
  bottom: number,
  narrow: number,
  wide: number,
  count: number,
): void {
  const [lit, light, , shade, deep] = P.stone
  const rise = (bottom - top) / count
  for (let i = 0; i < count; i++) {
    const half = Math.round(narrow + ((wide - narrow) * i) / Math.max(1, count - 1))
    const y = Math.round(top + rise * i)
    const h = Math.round(top + rise * (i + 1)) - y
    const tread = Math.max(2, Math.round(h * 0.6))
    b.rect(lit, cx - half, y, half * 2, 1)
    b.rect(light, cx - half, y + 1, half * 2, tread - 1)
    b.rect(shade, cx - half, y + tread, half * 2, h - tread)
    b.rect(deep, cx - half, y + h - 1, half * 2, 1)
    b.rect(shade, cx + half - 2, y, 2, h)
  }
}

/**
 * A length of the red carpet the couple walk in on, wide enough for them side by side. Over steps, it
 * folds at each of `treads`.
 */
export function carpet(b: Brush, cx: number, from: number, to: number, treads = 0): void {
  const [lit, plain, shade, deep] = P.carpet
  const long = Math.max(1, Math.round(to - from))
  b.rect(P.shadow, cx - CARPET + 2, from, CARPET * 2 + 1, long)
  b.rect(deep, cx - CARPET, from, CARPET * 2, long)
  b.rect(plain, cx - CARPET + 1, from, CARPET * 2 - 2, long)
  // woven with rows of small diamonds, one row between the next
  for (let row = 0; row * 7 < long; row++) {
    for (let x = cx - 21 + (row % 2) * 7; x <= cx + 21; x += 14) {
      const y = from + row * 7 + 3
      if (y + 1 >= to) break
      b.rect(lit, x - 1, y, 3, 1)
      b.rect(lit, x, y - 1, 1, 3)
      b.dot(P.gold[1], x, y)
    }
  }
  for (const side of [-1, 1]) {
    const x = side < 0 ? cx - CARPET + 3 : cx + CARPET - 6
    b.rect(P.gold[1], x, from, 3, long)
    b.rect(P.gold[0], x, from, 1, long)
    b.rect(P.gold[2], x + 2, from, 1, long)
  }
  for (let i = 1; i <= treads; i++) {
    const y = Math.round(from + (long * i) / treads)
    b.rect(shade, cx - CARPET + 1, y - 2, CARPET * 2 - 2, 1)
    b.rect(deep, cx - CARPET + 1, y - 1, CARPET * 2 - 2, 1)
  }
}

/** Broad cream flagstones, a little deeper towards the front, with moss in the odd joint. */
export function paving(b: Brush, x: number, y: number, width: number, height: number): void {
  const [lit, slab, joint, darker] = P.paving
  b.rect(joint, x, y, width, height)
  for (let at = y, row = 0; at < y + height; row++) {
    const course = 9 + Math.round(((at - y) / height) * 6)
    const wide = course * 2
    for (let sx = x - (row % 2) * course; sx < x + width; sx += wide) {
      const left = Math.max(x, sx + 1)
      const across = Math.min(x + width, sx + wide) - left
      const deep = Math.min(course - 1, y + height - at - 1)
      if (across <= 0 || deep <= 0) continue
      const tone = noise(row * 97 + sx, 7)
      b.rect(tone === 0 ? darker : slab, left, at + 1, across, deep)
      b.rect(lit, left, at + 1, across, 1)
      if (noise(row * 31 + sx, 9) === 0) b.rect(P.lawn[2], left, at, 3, 1)
    }
    at += course
  }
}
