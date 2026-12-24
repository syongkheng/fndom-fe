/**
 * Original pixel art for the way in: a petal-strewn aisle towards the stage, a flowered arch and a
 * flower stand on each side. All of it is still, so it is drawn once into the wall's backdrop.
 */
import { filler, G, noise, PETALS, spray } from './garden'
import { tableRadius, type WorldLayout } from './world'

const C = {
  path: '#6b5a4f',
  pathEdge: '#8d7a68',
  stone: '#d6cabb',
  stoneShade: '#a99c90',
}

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

export function drawEntrance(ctx: CanvasRenderingContext2D, layout: WorldLayout): void {
  const { entrance } = layout
  const arch = archBox(layout)
  const u = Math.max(2, Math.round(entrance.height / 45))
  const middle = arch.x + arch.width / 2
  const foot = entrance.y + entrance.height
  const fill = filler(ctx)

  const runner = Math.min(arch.width * 0.34, entrance.height * 0.9)
  const top = aisleTop(layout, runner / 2)
  // a gravel circle under the arch, then the aisle up to the stage
  ctx.fillStyle = C.path
  ctx.beginPath()
  ctx.ellipse(middle, foot, arch.width * 0.62, entrance.height * 0.42, 0, Math.PI, Math.PI * 2)
  ctx.fill()
  fill(C.path, middle - runner / 2, top, runner, foot - top)
  for (const side of [-1, 1]) {
    fill(C.pathEdge, middle + side * (runner / 2) - u / 2, top, u, foot - top)
  }
  // petals, thickest along the edges so names in the middle stay clear
  for (let y = top + u * 2, i = 0; y < foot; y += u * 2, i++) {
    const side = i % 2 ? 1 : -1
    const inward = (noise(i, 8) * runner) / 24
    const x = middle + side * (runner / 2 - inward - u * 2)
    fill(PETALS[noise(i + 31, 3)], x, y, u * 2, u)
    if (i % 5 === 0) fill(PETALS[1], middle + ((noise(i + 57, 9) - 4) * runner) / 16, y, u, u)
  }

  const half = arch.width / 2 - u * 4
  const rise = arch.height * 0.62
  const spring = arch.y + rise + u * 4
  for (const side of [-1, 1]) {
    fill(C.stone, middle + side * half - u, spring, u * 3, foot - spring)
  }
  // fairy lights hanging inside the curve, each with a soft glow
  for (let i = 1; i < 10; i++) {
    const angle = Math.PI * (1 + i / 10)
    const x = middle + Math.cos(angle) * half * 0.92
    const y = spring + Math.sin(angle) * rise * 0.7 + (i % 2) * u * 2
    ctx.globalAlpha = 0.18
    ctx.fillStyle = G.light
    ctx.beginPath()
    ctx.arc(x + u / 2, y + u / 2, u * 2.5, 0, Math.PI * 2)
    ctx.fill()
    ctx.globalAlpha = 1
    fill(G.light, x, y, u, u)
  }
  // the garland: along the curve, then down both posts, thinning towards the floor
  const around = Math.ceil((Math.PI * (half + rise)) / 2 / (u * 3))
  for (let i = 0; i <= around; i++) {
    const angle = Math.PI * (1 + i / around)
    spray(fill, middle + Math.cos(angle) * half, spring + Math.sin(angle) * rise, u, i)
  }
  for (const [s, side] of [-1, 1].entries()) {
    for (let y = spring + u * 4, i = 0; y < foot - u * 8; y += u * 5, i++) {
      spray(fill, middle + side * half, y, u, 200 + s * 50 + i)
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
    heads.forEach(([dx, dy], i) => spray(fill, x + dx * u, bowl + dy * u, u, 400 + s * 50 + i))
  }
}
