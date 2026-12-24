/** Original pixel-art planting: foliage, roses, cypresses, clipped hedges and grass. */
import { noise, type Brush } from './paint'
import { P } from './palette'

/** A leaf: two short strokes stepped on the diagonal. */
function leaf(b: Brush, color: string, x: number, y: number): void {
  b.rect(color, x, y, 2, 1)
  b.rect(color, x + 1, y + 1, 2, 1)
}

/** A mass of foliage lit from the upper left; `tones` run from lit to deepest. */
export function bush(
  b: Brush,
  tones: readonly string[],
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
): void {
  const deep = tones[tones.length - 1]
  const lump = Math.max(1.5, Math.min(rx, ry) * 0.3)
  const lumps = Math.max(7, Math.round((rx + ry) / lump))
  b.oval(deep, cx, cy, rx * 0.9, ry * 0.9)
  for (let i = 0; i < lumps; i++) {
    const angle = (i / lumps) * Math.PI * 2
    const x = cx + Math.cos(angle) * (rx - lump)
    const y = cy + Math.sin(angle) * (ry - lump)
    b.oval(deep, x, y, lump, lump)
  }
  for (let i = 0; i < (rx * ry) / 3; i++) {
    const at = seed * 977 + i * 13
    const angle = (noise(at, 1024) / 1024) * Math.PI * 2
    const far = Math.sqrt(noise(at + 1, 1024) / 1024)
    const dx = Math.cos(angle) * far
    const dy = Math.sin(angle) * far
    // the sun is up and to the left
    const light = -dx * 0.5 - dy * 0.85 + (noise(at + 2, 64) - 32) / 100
    if (light < -0.3) continue
    const tone = light > 0.65 ? 0 : light > 0.3 ? 1 : light > -0.02 ? 2 : 3
    leaf(b, tones[Math.min(tone, tones.length - 2)], cx + dx * (rx - 2), cy + dy * (ry - 2))
  }
}

/** A rose head in `tones` (light to dark): 0 a bud, 1 small, 2 full blown. */
export function rose(b: Brush, tones: readonly string[], x: number, y: number, size: number): void {
  const [lit, plain, shade, deep] = tones
  if (size === 0) {
    b.rect(plain, x, y, 2, 1)
    b.rect(shade, x, y + 1, 2, 1)
    b.dot(lit, x, y)
  } else if (size === 1) {
    b.rect(plain, x - 1, y - 1, 3, 3)
    b.rect(lit, x - 1, y - 1, 2, 1)
    b.rect(shade, x - 1, y + 1, 3, 1)
    b.dot(deep, x, y)
  } else {
    b.rect(plain, x - 1, y - 2, 3, 5)
    b.rect(plain, x - 2, y - 1, 5, 3)
    b.rect(lit, x - 1, y - 2, 2, 1)
    b.rect(lit, x - 2, y - 1, 1, 2)
    b.rect(shade, x - 1, y + 2, 3, 1)
    b.rect(shade, x + 2, y, 1, 2)
    b.rect(deep, x, y, 2, 1)
    b.dot(deep, x - 1, y + 1)
    b.dot(lit, x, y - 1)
  }
}

/** Leaves crowded with pink and ivory heads. */
export function roseBush(
  b: Brush,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
): void {
  bush(b, P.hedge.slice(1), cx, cy, rx, ry, seed)
  for (let i = 0; i < (rx * ry) / 15 + 2; i++) {
    const at = seed * 389 + i * 29
    const angle = (noise(at, 1024) / 1024) * Math.PI * 2
    const far = Math.sqrt(noise(at + 1, 1024) / 1024) * 0.85
    const x = cx + Math.cos(angle) * far * rx
    const y = cy + Math.sin(angle) * far * ry - ry * 0.12
    const kind = noise(at + 2, 10)
    rose(b, kind % 5 === 0 ? P.ivory : P.rose, x, y, kind < 3 ? 0 : kind < 7 ? 1 : 2)
  }
}

/** A tall slim cypress standing on `bottom`, `half` pixels either side of `cx` at its fullest. */
export function cypress(
  b: Brush,
  cx: number,
  bottom: number,
  height: number,
  half: number,
  seed: number,
): void {
  const [lit, light, mid, dark, deep] = P.cypress
  const top = bottom - height
  // pointed at the top, fullest two thirds down, drawn in a little at the foot
  const spread = (y: number) => {
    const t = y / height
    const share = t < 0.66 ? (t / 0.66) ** 0.75 : 1 - ((t - 0.66) / 0.34) ** 2 * 0.4
    return Math.max(1, Math.round(half * share + (noise(seed + (y >> 1), 5) - 2) * 0.4))
  }
  b.rect(P.trunk, cx - 1, bottom - 1, 3, 3)
  for (let y = 0; y < height; y++) {
    const w = spread(y)
    b.rect(dark, cx - w, top + y, w * 2, 1)
    b.rect(deep, cx + w * 0.3, top + y, w * 0.7, 1)
  }
  // upward sprigs, thickest and palest on the sunny side
  for (let i = 0; i < height * half * 0.24; i++) {
    const at = seed * 61 + i * 7
    const y = noise(at, Math.max(1, height - 4))
    const w = spread(y)
    const across = noise(at + 1, 100) / 100
    const x = cx - w + across * w * 1.5
    const tone = across < 0.2 ? (noise(at + 2, 3) ? light : lit) : across < 0.55 ? light : mid
    b.rect(tone, x, top + y, 1, 2 + noise(at + 3, 2))
  }
}

/** A clipped hedge seen from a little above: a sunlit top over a shaded face. */
export function hedge(
  b: Brush,
  x: number,
  y: number,
  width: number,
  height: number,
  seed: number,
): void {
  const [lit, light, mid, face, dark, deep] = P.hedge
  const top = Math.max(3, Math.round(height * 0.4))
  const across = (at: number) => x + (noise(at, 1000) / 1000) * Math.max(1, width - 3)
  b.rect(P.shadow, x + 2, y + height, width, 2)
  b.rect(face, x, y + top, width, height - top)
  b.rect(light, x, y + 1, width, top - 1)
  for (let i = 0; i < width; i += 2) {
    const rise = noise(seed * 7 + i, 2)
    b.rect(lit, x + i, y + 1 - rise, Math.min(2, width - i), 1 + rise)
  }
  for (let i = 0; i < (width * top) / 9; i++) {
    const at = seed * 53 + i * 11
    const down = noise(at + 1, Math.max(1, top - 2))
    leaf(b, noise(at + 2, 3) ? mid : lit, across(at), y + 1 + down)
  }
  for (let i = 0; i < (width * (height - top)) / 8; i++) {
    const at = seed * 59 + i * 17
    const down = noise(at + 1, Math.max(1, height - top - 2))
    const tone = down < (height - top) / 3 ? mid : noise(at + 2, 3) ? dark : light
    leaf(b, tone, across(at), y + top + down)
  }
  // the top hangs a little over the face
  for (let i = 0; i < width; i += 3) {
    b.rect(mid, x + i, y + top - 1 + noise(seed + i, 2), Math.min(2, width - i), 1)
  }
  b.rect(deep, x, y + height - 1, width, 1)
  b.rect(dark, x + width - 2, y + 2, 2, height - 3)
}

/** A few blades of grass. */
export function tuft(b: Brush, color: string, x: number, y: number): void {
  b.rect(color, x, y, 1, 2)
  b.rect(color, x + 2, y, 1, 2)
  b.dot(color, x + 1, y + 1)
}
