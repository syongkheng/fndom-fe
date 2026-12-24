/**
 * Original pixel art for the way in: a flowered arch, a runner towards the stage and a flower stand
 * on each side. All of it is still, so it is drawn once into the wall's backdrop.
 */
import { tableRadius, type WorldLayout } from './world'

const C = {
  rug: '#3d2c42',
  runner: '#523044',
  trim: '#a8895a',
  post: '#8a6a50',
  stone: '#b9aec6',
  stoneShade: '#8d829e',
  leaf: '#4f8658',
  leafDark: '#3a6644',
  light: '#f5d89a',
  heart: '#ffd65a',
}
const PETALS = ['#f7a8d8', '#ffffff', '#ff7aa2', '#c9a0ff', '#f4d9c0', '#ff8a5c']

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

/** How far up the runner can go without passing under a table. */
export function aisleTop({ stage, cells }: WorldLayout, halfWidth: number): number {
  const middle = stage.x + stage.width / 2
  return cells.reduce((top, cell) => {
    const { rx, ry } = tableRadius(cell)
    const inTheWay = Math.abs(cell.cx - middle) < halfWidth + rx
    return inTheWay ? Math.max(top, cell.cy + ry * 1.5) : top
  }, stage.y + stage.height)
}

/** The same "random" number for the same `n`, so the flowers don't reshuffle on every resize. */
const noise = (n: number, size: number) => (Math.imul(n + 1, 0x9e3779b1) >>> 16) % size

export function drawEntrance(ctx: CanvasRenderingContext2D, layout: WorldLayout): void {
  const { entrance } = layout
  const arch = archBox(layout)
  const u = Math.max(2, Math.round(entrance.height / 45))
  const middle = arch.x + arch.width / 2
  const foot = entrance.y + entrance.height
  const fill = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }

  ctx.fillStyle = C.rug
  ctx.beginPath()
  ctx.roundRect(entrance.x, entrance.y, entrance.width, entrance.height, [18, 18, 0, 0])
  ctx.fill()

  const runner = Math.min(arch.width * 0.34, entrance.height * 0.9)
  const top = aisleTop(layout, runner / 2)
  fill(C.runner, middle - runner / 2, top, runner, foot - top)
  for (const side of [-1, 1]) {
    fill(C.trim, middle + side * (runner / 2 - u * 2) - u / 2, top, u, foot - top)
  }

  /** A flower head: four petals round a heart. */
  const bloom = (x: number, y: number, size: number, petal: string) => {
    fill(petal, x - size, y, size * 3, size)
    fill(petal, x, y - size, size, size * 3)
    fill(C.heart, x, y, size, size)
  }
  /** Leaves with a flower on top, somewhere near (`x`, `y`). */
  const spray = (x: number, y: number, n: number) => {
    const dx = (noise(n, 5) - 2) * u
    const dy = (noise(n + 101, 5) - 2) * u
    fill(C.leafDark, x - u * 3 + dy, y - u + dx, u * 4, u * 3)
    fill(C.leaf, x - u + dx, y - u * 3 + dy, u * 3, u * 4)
    bloom(x + dx, y + dy, u * (noise(n + 7, 3) === 0 ? 2 : 1), PETALS[noise(n + 13, PETALS.length)])
  }

  const half = arch.width / 2 - u * 4
  const rise = arch.height * 0.62
  const spring = arch.y + rise + u * 4
  for (const side of [-1, 1]) {
    fill(C.post, middle + side * half - u, spring, u * 3, foot - spring)
  }
  // fairy lights hanging inside the curve, each with a soft glow
  for (let i = 1; i < 10; i++) {
    const angle = Math.PI * (1 + i / 10)
    const x = middle + Math.cos(angle) * half * 0.92
    const y = spring + Math.sin(angle) * rise * 0.7 + (i % 2) * u * 2
    ctx.globalAlpha = 0.18
    ctx.fillStyle = C.light
    ctx.beginPath()
    ctx.arc(x + u / 2, y + u / 2, u * 2.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
    fill(C.light, x, y, u, u)
  }
  // the garland: along the curve, then down both posts, thinning towards the floor
  const around = Math.ceil((Math.PI * (half + rise)) / 2 / (u * 3))
  for (let i = 0; i <= around; i++) {
    const angle = Math.PI * (1 + i / around)
    spray(middle + Math.cos(angle) * half, spring + Math.sin(angle) * rise, i)
  }
  for (const [s, side] of [-1, 1].entries()) {
    for (let y = spring + u * 4, i = 0; y < foot - u * 8; y += u * 5, i++) {
      spray(middle + side * half, y, 200 + s * 50 + i)
    }
  }

  // a stone stand with a bouquet either side of the arch
  for (const [s, side] of [-1, 1].entries()) {
    const x = middle + side * (arch.width / 2 + u * 10)
    const bowl = foot - entrance.height * 0.42
    fill(C.stoneShade, x - u * 5, foot - u * 3, u * 11, u * 3)
    fill(C.stone, x - u * 2, bowl, u * 5, foot - u * 3 - bowl)
    fill(C.stoneShade, x + u, bowl, u * 2, foot - u * 3 - bowl)
    fill(C.stone, x - u * 6, bowl - u * 2, u * 13, u * 3)
    const heads = [
      [-4, -4],
      [4, -4],
      [0, -6],
      [-2, -10],
      [3, -11],
      [0, -14],
    ]
    heads.forEach(([dx, dy], i) => spray(x + dx * u, bowl + dy * u, 400 + s * 50 + i))
  }
}
