/**
 * Original pixel art for the way in: stone steps under a flowered arch, between foreground hedges,
 * balustrades, urns and rose bushes. All of it is still, so it is drawn once into the backdrop.
 */
import { balustrade, filler, G, hedge, noise, pixel, roses, spray, urn } from './garden'
import type { WorldLayout } from './world'

/** Where the arch stands: inside the entrance strip, so nobody's standing place is under it. */
export function archBox({ entrance }: WorldLayout) {
  const width = Math.min(entrance.width * 0.52, entrance.height * 2.4)
  return {
    x: entrance.x + (entrance.width - width) / 2,
    y: entrance.y,
    width,
    height: entrance.height,
  }
}

export function drawEntrance(ctx: CanvasRenderingContext2D, layout: WorldLayout): void {
  const { entrance } = layout
  const arch = archBox(layout)
  const fill = filler(ctx)
  const u = Math.max(2, Math.round(entrance.height / 36))
  const p = pixel(layout)
  const middle = arch.x + arch.width / 2
  const foot = entrance.y + entrance.height
  const screen = middle * 2
  const [lit, plain, shaded] = G.stone

  // steps coming up through the arch, wider towards the front
  const steps = 5
  const rise = (foot - entrance.y - entrance.height * 0.3) / steps
  for (let i = 0; i < steps; i++) {
    const half = arch.width * (0.3 + i * 0.035)
    const y = entrance.y + entrance.height * 0.3 + rise * i
    fill(lit, middle - half, y, half * 2, rise * 0.55)
    fill(i % 2 ? shaded : plain, middle - half, y + rise * 0.55, half * 2, rise * 0.45 + 1)
  }

  // the foreground: hedge over balustrade, with roses in front, out to both edges
  const inner = arch.width / 2 + u * 20
  for (const side of [-1, 1]) {
    const from = side < 0 ? 0 : middle + inner
    const wide = middle - inner
    const top = entrance.y + entrance.height * 0.3
    hedge(fill, from, top, wide, entrance.height * 0.3, p)
    balustrade(fill, from, top + entrance.height * 0.3, wide, foot - top - entrance.height * 0.3, p)
    const r = entrance.height * 0.2
    for (const [i, share] of [0.1, 0.36, 0.68, 0.9].entries()) {
      const x = side < 0 ? wide * share : screen - wide * share
      roses(fill, x, foot - r * (noise(i, 2) ? 0.55 : 0.4), r, p, 500 + i + side * 8)
    }
    urn(fill, middle + side * inner, top + entrance.height * 0.3, p, 560 + side)
    fill(plain, middle + side * inner - p * 4, top + entrance.height * 0.3, p * 9, foot - top)
  }

  const half = arch.width / 2 - u * 4
  const curve = arch.height * 0.6
  const spring = arch.y + curve + u * 3
  for (const side of [-1, 1]) {
    const x = middle + side * half
    fill(G.tree[2], x - u * 2.5, spring, u * 5, foot - spring)
    fill(lit, x - u * 2, spring, u * 4, foot - spring)
    fill(shaded, x + u, spring, u, foot - spring)
  }
  // lights hanging inside the curve
  for (let i = 1; i < 10; i++) {
    const angle = Math.PI * (1 + i / 10)
    const x = middle + Math.cos(angle) * half * 0.92
    const y = spring + Math.sin(angle) * curve * 0.7 + (i % 2) * u * 2
    fill(G.light, x, y, u * 2, u * 2)
  }
  // the garland: thick along the curve, then down both posts
  const around = Math.ceil((Math.PI * (half + curve)) / 2 / (u * 3))
  for (let i = 0; i <= around; i++) {
    const angle = Math.PI * (1 + i / around)
    spray(fill, middle + Math.cos(angle) * half, spring + Math.sin(angle) * curve, u, i)
  }
  for (const [s, side] of [-1, 1].entries()) {
    for (let y = spring + u * 4, i = 0; y < foot - u * 8; y += u * 5, i++) {
      spray(fill, middle + side * half, y, u, 200 + s * 50 + i)
    }
    roses(fill, middle + side * half, foot - u * 5, u * 8, u, 250 + s)
  }
}
