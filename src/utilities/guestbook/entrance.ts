/**
 * Original pixel art for the way in: stone steps under an arch of flowers, between balustrades and
 * lotus ponds. All of it is still, so it is painted once with the garden.
 */
import { bush, rose, roseBush } from './flora'
import { toArt } from './garden'
import { noise, type Brush } from './paint'
import { P } from './palette'
import { pondArt, ponds } from './pond'
import { balustrade, carpet, pedestal, steps, urn } from './stonework'
import { archBox, pixel, type WorldLayout } from './world'

export { archBox }

/** An arch in art pixels: its middle, half width, where the curve springs and how high it rises. */
export interface ArchShape {
  cx: number
  half: number
  spring: number
  rise: number
  foot: number
}

function archShape(layout: WorldLayout): ArchShape {
  const box = toArt(archBox(layout), pixel(layout))
  return {
    cx: Math.round(box.x + box.width / 2),
    half: Math.round(box.width / 2) - 9,
    spring: box.y + Math.round(box.height * 0.56),
    rise: Math.round(box.height * 0.5),
    foot: box.y + box.height,
  }
}

/** Fairy lights hanging inside the curve. */
const lightsOf = ({ cx, half, spring, rise }: ArchShape) =>
  Array.from({ length: 9 }, (_, i) => {
    const angle = Math.PI * (1 + (i + 1) / 10)
    return {
      x: Math.round(cx + Math.cos(angle) * half * 0.8),
      y: Math.round(spring + Math.sin(angle) * rise * 0.6 + (i % 2) * 2),
    }
  })

/** The entrance's, in art pixels. */
export const archLights = (layout: WorldLayout) => lightsOf(archShape(layout))

const HEADS = [P.ivory, P.rose, P.ivory, P.peach, P.rose]

/** A bunch of the arch's flowers. */
function posy(b: Brush, x: number, y: number, seed: number): void {
  bush(b, P.leaf, x, y, 11, 9, seed)
  rose(b, P.ivory, x - 4, y - 2, 2)
  rose(b, P.rose, x + 4, y, 2)
  rose(b, P.peach, x, y + 3, 2)
  rose(b, P.rose, x + 1, y - 5, 1)
  rose(b, P.ivory, x - 6, y + 3, 1)
  rose(b, P.peach, x + 6, y - 4, 0)
}

export function floralArch(b: Brush, shape: ArchShape): void {
  const { cx, half, spring, rise, foot } = shape
  const [lit, plain, shade, deep] = P.ivory
  // posts of white-painted wood
  for (const side of [-1, 1]) {
    const x = cx + side * half
    b.rect(P.shadow, x - 1, foot - 3, 10, 4)
    b.rect(deep, x - 3, spring, 7, foot - spring)
    b.rect(plain, x - 2, spring, 5, foot - spring)
    b.rect(lit, x - 2, spring, 2, foot - spring)
    b.rect(shade, x + 1, spring, 2, foot - spring)
  }
  const at = (share: number, out = 0) => ({
    x: cx + Math.cos(Math.PI * (1 + share)) * (half + out),
    y: spring + Math.sin(Math.PI * (1 + share)) * (rise + out),
  })
  const count = Math.ceil((Math.PI * (half + rise)) / 2 / 5)
  // deep leaves first, then paler sprigs over them
  for (let i = 0; i <= count; i++) {
    const { x, y } = at(i / count)
    bush(b, P.leaf.slice(1), x, y, 9, 8, 600 + i)
  }
  for (let i = 0; i <= count * 2; i++) {
    const { x, y } = at(i / (count * 2), noise(i, 7) - 2)
    bush(b, P.leaf, x, y - 1, 5, 4, 640 + i)
  }
  // new growth catching the sun
  for (let i = 0; i < count * 5; i++) {
    const { x, y } = at(noise(i + 300, 1000) / 1000, noise(i + 400, 13) - 6)
    b.rect(P.leaf[noise(i, 3) ? 1 : 0], x, y - 1, 2, 1)
  }
  // vines trailing from the curve
  for (const i of [2, 5, count - 5, count - 2]) {
    const { x, y } = at(i / count, -4)
    for (let k = 0; k < 6 + noise(i, 6); k++) {
      b.dot(P.leaf[3], x + (k % 4 < 2 ? 0 : 1), y + 4 + k)
      if (k % 3 === 1) b.rect(P.leaf[1], x + (k % 2 ? -2 : 1), y + 4 + k, 2, 1)
    }
  }
  // two rows of full heads, with buds reaching out between
  for (let i = 0; i <= count; i++) {
    const head = at(i / count, 2 + noise(i + 20, 3))
    rose(b, HEADS[i % HEADS.length], head.x, head.y, 2)
    if (i === count) break
    const inner = at((i + 0.5) / count, noise(i + 60, 3) - 4)
    rose(b, HEADS[(i + 2) % HEADS.length], inner.x, inner.y, i % 3 ? 2 : 1)
    const bud = at((i + 0.3) / count, 6 + noise(i + 80, 3))
    rose(b, HEADS[(i + 3) % HEADS.length], bud.x, bud.y, noise(i, 2))
  }
  // greenery climbing the posts, with a posy where the curve springs and at the foot
  for (const [s, side] of [-1, 1].entries()) {
    const x = cx + side * half
    for (let y = spring + 5, i = 0; y < foot - 8; y += 4, i++) {
      const lean = i % 2 ? 2 : -2
      bush(b, P.leaf.slice(1), x + lean, y, 3, 3, 700 + s * 30 + i)
      if (i % 2 === 0) rose(b, HEADS[(i + s) % HEADS.length], x - lean, y, 1)
    }
    posy(b, x, spring + 2, 760 + s)
    posy(b, x, foot - 6, 770 + s)
  }
  for (const { x, y } of lightsOf(shape)) {
    b.dot(P.gold[3], x, y - 1)
    b.rect(P.gold[1], x, y, 2, 2)
    b.dot(P.gold[0], x, y)
  }
}

export function paintEntrance(b: Brush, layout: WorldLayout, width: number, height: number): void {
  const door = toArt(layout.entrance, pixel(layout))
  const shape = archShape(layout)
  const { cx, half } = shape
  const foot = door.y + door.height
  const top = door.y + Math.round(door.height * 0.3)

  // steps coming up through the arch, wider towards the front, with the carpet's end on them
  steps(b, cx, top + 5, foot + 3, half * 0.86, half * 1.02, 5)
  carpet(b, cx, top + 5, foot + 3, 5)

  // the foreground: a balustrade with a pond before it, and roses in the corners
  const inner = half + 20
  for (const [i, pond] of ponds(layout, width, height).entries()) {
    const side = i ? 1 : -1
    const from = i ? cx + inner : 0
    const wide = i ? width - from : cx - inner
    balustrade(b, from, top, wide, pond.y - 4 - top)
    pondArt(b, pond, i)
    const r = Math.round(door.height * 0.19)
    roseBush(b, i ? width : 0, height - r * 0.6, r * 1.8, r, 520 + i)
    const post = cx + side * inner
    pedestal(b, post, foot, 12, foot - top - 6)
    urn(b, post, top + 5, 560 + side)
  }
  floralArch(b, shape)
}
