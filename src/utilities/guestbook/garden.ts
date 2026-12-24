/**
 * Original pixel art for the garden behind the wall: a dusk sky, trees and hedges, a mown lawn,
 * flower beds and the couple's pergola. All of it is still, so it is drawn once into the backdrop.
 * Kept muted, so the people, names and notes in front of it stay the brightest things.
 */
import type { WorldLayout } from './world'

export const G = {
  skyTop: '#1f2147',
  skyMid: '#5b4468',
  skyLow: '#b9786a',
  treeFar: '#3f4a4e',
  treeNear: '#2f4238',
  hedge: '#2b4532',
  hedgeLight: '#3b5a3e',
  lawnBack: '#44603f',
  lawnFront: '#334c35',
  blade: '#55764a',
  shadow: '#2c412f',
  wood: '#6e5444',
  woodDark: '#553f34',
  post: '#d6cabb',
  postShade: '#a99c90',
  leaf: '#4f8658',
  leafDark: '#355c3f',
  light: '#f5d89a',
  heart: '#ffd65a',
}
export const PETALS = ['#f2a5cf', '#f4efe8', '#ee7898', '#bd9bea', '#eccfb6', '#ee875c']

export type Fill = (color: string, x: number, y: number, w: number, h: number) => void

export const filler =
  (ctx: CanvasRenderingContext2D): Fill =>
  (color, x, y, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }

/** The same "random" number for the same `n`, so nothing reshuffles on a resize. */
export function noise(n: number, size: number): number {
  let hash = Math.imul(n + 1, 0x9e3779b1)
  hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b)
  return ((hash ^ (hash >>> 13)) >>> 0) % size
}

/** A flower head: four petals round a heart. */
export function bloom(fill: Fill, x: number, y: number, size: number, petal: string): void {
  fill(petal, x - size, y, size * 3, size)
  fill(petal, x, y - size, size, size * 3)
  fill(G.heart, x, y, size, size)
}

/** Leaves with a flower on top, somewhere near (`x`, `y`). */
export function spray(fill: Fill, x: number, y: number, u: number, n: number): void {
  const dx = (noise(n, 5) - 2) * u
  const dy = (noise(n + 101, 5) - 2) * u
  fill(G.leafDark, x - u * 3 + dy, y - u + dx, u * 4, u * 3)
  fill(G.leaf, x - u + dx, y - u * 3 + dy, u * 3, u * 4)
  const size = u * (noise(n + 7, 3) === 0 ? 2 : 1)
  bloom(fill, x + dx, y + dy, size, PETALS[noise(n + 13, PETALS.length)])
}

/** Where the sky meets the lawn. */
export const horizon = ({ stage }: WorldLayout) => stage.y + stage.height * 0.62

/** The pergola stands behind the couple, its beam below the title. */
export function pergolaBox({ stage }: WorldLayout) {
  const width = Math.min(stage.width * 0.7, stage.height * 2.4)
  const top = stage.y + stage.height * 0.3
  return {
    x: stage.x + (stage.width - width) / 2,
    y: top,
    width,
    height: stage.y + stage.height * 0.88 - top,
  }
}

function disc(ctx: CanvasRenderingContext2D, color: string, x: number, y: number, r: number): void {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}

function drawSky(ctx: CanvasRenderingContext2D, width: number, ground: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, ground)
  sky.addColorStop(0, G.skyTop)
  sky.addColorStop(0.6, G.skyMid)
  sky.addColorStop(1, G.skyLow)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, ground)
}

/** Two rows of treetops and a clipped hedge along the horizon. */
function drawTreeline(ctx: CanvasRenderingContext2D, width: number, ground: number): void {
  const fill = filler(ctx)
  const r = Math.max(14, ground * 0.13)
  for (const [row, color] of [G.treeFar, G.treeNear].entries()) {
    for (let x = -r, i = row * 50; x < width + r; x += r * 1.1, i++) {
      const size = r * (0.7 + noise(i, 7) / 10)
      const y = ground - r * (1.5 - row * 0.8) - (noise(i + 3, 5) * r) / 10
      disc(ctx, color, x, y, size)
      fill(color, x - size, y, size * 2, ground - y)
    }
  }
  const tall = r * 0.8
  fill(G.hedge, 0, ground - tall, width, tall)
  const u = Math.max(2, Math.round(r / 9))
  for (let x = 0, i = 0; x < width; x += u * 2, i++) {
    fill(G.hedgeLight, x, ground - tall + noise(i, 4) * u, u, u)
    fill(G.hedge, x, ground - tall - noise(i + 9, 2) * u, u * 2, u)
    fill(G.hedgeLight, x + u, ground - tall * 0.5 + (noise(i + 21, 4) - 2) * u, u, u)
  }
}

/** Mown stripes, tufts of grass and the odd daisy. */
function drawLawn(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  ground: number,
): void {
  const fill = filler(ctx)
  const lawn = ctx.createLinearGradient(0, ground, 0, height)
  lawn.addColorStop(0, G.lawnBack)
  lawn.addColorStop(1, G.lawnFront)
  ctx.fillStyle = lawn
  ctx.fillRect(0, ground, width, height - ground)
  const stripe = Math.max(40, width / 16)
  ctx.globalAlpha = 0.07
  for (let x = 0; x < width; x += stripe * 2) fill(G.light, x, ground, stripe, height - ground)
  ctx.globalAlpha = 1

  const u = Math.max(2, Math.round(height / 450))
  const count = Math.round((width * (height - ground)) / 1800)
  for (let i = 0; i < count; i++) {
    const x = noise(i, 4096) * (width / 4096)
    const y = ground + noise(i + 7919, 4096) * ((height - ground) / 4096)
    const color = i % 3 ? G.blade : G.shadow
    fill(color, x, y, u, u * 2)
    fill(color, x + u * 2, y + u, u, u)
    if (i % 41 === 0) fill(i % 2 ? PETALS[1] : PETALS[4], x + u, y - u, u, u)
  }
}

/** A clump of leaves and flowers. */
function bush(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, n: number): void {
  const fill = filler(ctx)
  const u = Math.max(2, Math.round(r / 9))
  disc(ctx, G.leafDark, x, y, r)
  disc(ctx, G.leafDark, x - r * 0.8, y + r * 0.3, r * 0.7)
  disc(ctx, G.leafDark, x + r * 0.8, y + r * 0.3, r * 0.7)
  for (let i = 0; i < 7; i++) {
    const at = n * 17 + i
    spray(fill, x + ((noise(at, 13) - 6) * r) / 7, y + ((noise(at + 5, 11) - 6) * r) / 9, u, at)
  }
}

/** Narrow borders down the sides, and fuller beds in the front corners nobody stands in. */
function drawBeds(
  ctx: CanvasRenderingContext2D,
  { floor, entrance }: WorldLayout,
  width: number,
  height: number,
  ground: number,
): void {
  const small = Math.max(8, floor.x * 0.8)
  for (let y = ground + small, i = 0; y < entrance.y; y += small * 2.6, i++) {
    bush(ctx, 0, y, small, 300 + i)
    bush(ctx, width, y, small, 400 + i)
  }
  const big = Math.min(entrance.height * 0.3, entrance.x * 0.3)
  for (const [i, share] of [0.12, 0.45, 0.78].entries()) {
    const lift = i === 1 ? big * 0.2 : 0
    bush(ctx, entrance.x * share, height - big * 0.6 - lift, big, 500 + i)
    bush(ctx, width - entrance.x * share, height - big * 0.6 - lift, big, 600 + i)
  }
}

/** A wooden deck with a flowered pergola for the couple to stand under. */
function drawPergola(ctx: CanvasRenderingContext2D, layout: WorldLayout): void {
  const fill = filler(ctx)
  const { stage } = layout
  const box = pergolaBox(layout)
  const u = Math.max(2, Math.round(stage.height / 80))
  const middle = box.x + box.width / 2
  const foot = box.y + box.height

  const deckTop = horizon(layout) - stage.height * 0.04
  const deckHeight = stage.y + stage.height * 0.96 - deckTop
  fill(G.wood, stage.x, deckTop, stage.width, deckHeight)
  for (let y = deckTop + u * 4; y < deckTop + deckHeight; y += u * 4) {
    fill(G.woodDark, stage.x, y, stage.width, 1)
  }
  fill(G.light, stage.x, deckTop + deckHeight, stage.width, 3)

  // the back posts are set in, which gives the roof its depth
  for (const side of [-1, 1]) {
    fill(G.postShade, middle + side * box.width * 0.34 - u, box.y, u * 2, box.height * 0.82)
    fill(G.post, middle + (side * box.width) / 2 - u * 2, box.y, u * 4, box.height)
  }
  fill(G.post, box.x - u * 6, box.y, box.width + u * 12, u * 3)
  fill(G.postShade, box.x - u * 6, box.y + u * 3, box.width + u * 12, u)
  for (let x = box.x - u * 3; x < box.x + box.width; x += u * 9) {
    fill(G.postShade, x, box.y - u * 3, u * 2, u * 3)
  }

  // vines along the beam and down the front posts
  for (let x = box.x - u * 4, i = 0; x <= box.x + box.width + u * 4; x += u * 5, i++) {
    spray(fill, x, box.y + u, u, 700 + i)
  }
  for (const [s, side] of [-1, 1].entries()) {
    const x = middle + (side * box.width) / 2
    for (let y = box.y + u * 7, i = 0; y < foot - u * 10; y += u * 6, i++) {
      spray(fill, x, y, u, 800 + s * 40 + i)
    }
    // flowers at the foot of each post, leaving the middle to the couple
    for (let i = 0; i < 4; i++) {
      bush(ctx, x - side * u * (i * 7 - 6), foot - u * (i % 2 ? 2 : 4), u * 5, 900 + s * 10 + i)
    }
  }
}

/** Strings of fairy lights across the sky. */
function drawLights(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const fill = filler(ctx)
  const span = width / 6
  for (let x = 0; x <= width; x += 18) {
    const y = 6 + Math.sin(((x % span) / span) * Math.PI) * height * 0.03
    ctx.globalAlpha = 0.18
    disc(ctx, G.light, x + 1.5, y + 1.5, 6)
    ctx.globalAlpha = 0.85
    fill(G.light, x, y, 3, 3)
  }
  ctx.globalAlpha = 1
}

export function drawGarden(
  ctx: CanvasRenderingContext2D,
  layout: WorldLayout,
  width: number,
  height: number,
): void {
  const ground = horizon(layout)
  drawSky(ctx, width, ground)
  drawTreeline(ctx, width, ground)
  drawLawn(ctx, width, height, ground)
  drawBeds(ctx, layout, width, height, ground)
  drawPergola(ctx, layout)
  drawLights(ctx, width, height)
}
