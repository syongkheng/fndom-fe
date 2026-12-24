/** Canvas drawing for the wall. Guest text only ever goes through fillText. */
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import {
  bubbleProgress,
  placeBubble,
  placeNames,
  uncrowdedNames,
  type Box,
  type Bubble,
  type NameTag,
  type Obstacle,
} from './bubbles'
import { drawAvatar } from './sprite'
import { truncate, wrapText } from './text'
import type { WallActor, WallModel } from './wallModel'
import { archBox, drawEntrance } from './entrance'
import { drawGarden, drawWater } from './garden'
import { drawVase } from './vase'
import { centrepiece, crowdScale, solids, tableRadius, type Cell, type WorldLayout } from './world'

export const FONT = "'Nunito', 'Noto Sans SC', 'PingFang SC', system-ui, sans-serif"

/** A fixed, muted evening palette: the wall is a backdrop, whatever theme the app uses. */
const C = {
  light: '#f5d89a',
  cloth: '#e6dcc6',
  clothShade: '#b9ac92',
  clothDeep: '#968a74',
  mat: '#8f9c7c',
  shadow: '#3f573b',
  ink: '#1d241f',
  pill: 'rgba(24, 34, 28, 0.78)',
  name: '#f6f1e4',
  bubble: 'rgba(251, 244, 232, 0.75)',
  bubbleEdge: 'rgba(74, 68, 56, 0.75)',
  ringTrack: '#c2a886',
  ringArc: '#c4361f',
}

/** A note's padding and countdown radius, in font sizes. */
const PAD = 0.45
const RING = 0.36

const BRIDE: GuestbookAvatar = {
  hair: 'bun',
  top: 'dress',
  bottom: 'skirt',
  accessory: 'flower',
  skinColor: '#f1c7a3',
  hairColor: '#3b2a20',
  topColor: '#f4f1ea',
  bottomColor: '#f4f1ea',
}
const GROOM: GuestbookAvatar = {
  hair: 'short',
  top: 'suit',
  bottom: 'trousers',
  accessory: 'bowtie',
  skinColor: '#dfa779',
  hairColor: '#1c1716',
  topColor: '#2a2a33',
  bottomColor: '#2a2a33',
}

export function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  layout: WorldLayout,
  width: number,
  height: number,
): void {
  drawGarden(ctx, layout, width, height)
  drawEntrance(ctx, layout)
}

/** Scenery: nobody is assigned to a table, so none is numbered. */
function drawTable(ctx: CanvasRenderingContext2D, cell: Cell, table: number): void {
  const { rx, ry } = tableRadius(cell)
  const ellipse = (y: number, color: string, share = 1) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(cell.cx, y, rx * share, ry * share, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  // shadow on the grass, the cloth's fall, its top, and a sage mat so pale vases show
  ellipse(cell.cy + ry * 0.55, C.shadow, 1.08)
  ellipse(cell.cy + ry * 0.4, C.clothDeep)
  ellipse(cell.cy + ry * 0.24, C.clothShade)
  ellipse(cell.cy, C.cloth)
  ellipse(cell.cy + ry * 0.12, C.mat, 0.55)
  const vase = centrepiece(cell)
  drawVase(ctx, table, cell.cx, vase.bottom, vase.scale)
}

export interface FrameLabels {
  entrance: string
  hi: string
}

/** Where each bubble sits from its speaker, for as long as it is up. */
const held = new WeakMap<Bubble, { x: number; y: number }>()

interface Anchor {
  x: number
  head: number
}

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  model: WallModel,
  layout: WorldLayout,
  size: { width: number; height: number },
  timeMs: number,
  labels: FrameLabels,
): void {
  const { stage, cells } = layout
  const scale = crowdScale(layout, model.actors.size)

  drawWater(ctx, layout, timeMs)

  const door = layout.entrance
  const arch = archBox(layout)
  plaque(
    ctx,
    labels.entrance,
    arch.x + arch.width / 2,
    door.y + door.height * 0.74,
    Math.round(Math.max(14, door.height * 0.18)),
    arch.width / 2,
  )

  // the couple on the stage, with the title above them
  const coupleScale = Math.max(2, Math.round(stage.height / 48))
  const floor = stage.y + stage.height * 0.88
  const breath = Math.floor(timeMs / 700) % 2
  drawAvatar(ctx, BRIDE, size.width / 2 - 9 * coupleScale, floor - breath, coupleScale)
  drawAvatar(ctx, GROOM, size.width / 2 + 9 * coupleScale, floor - (1 - breath), coupleScale)
  const titleSize = Math.round(Math.max(18, stage.height * 0.12))
  const titleY = stage.y + titleSize * 0.7
  plaque(ctx, model.state.title, size.width / 2, titleY, titleSize, stage.width * 0.92)

  const items: { y: number; draw: () => void }[] = cells.map((cell, table) => ({
    y: cell.cy,
    draw: () => drawTable(ctx, cell, table),
  }))
  const anchors = new Map<number, Anchor>()
  // nicknames go on top of everything, so no table cuts one in half
  const names: (NameTag & { speaker: boolean })[] = []
  const bodies: Box[] = []
  const nameSize = Math.max(10, Math.min(16, size.height * 0.016))
  // what speech bubbles keep clear of where there is room: the title, couple, tables, flowers and guests
  const obstacles: Obstacle[] = cells.map((cell) => {
    const { rx, ry } = tableRadius(cell)
    const top = Math.min(cell.cy - ry, centrepiece(cell).y)
    return { x: cell.cx - rx, y: top, width: rx * 2, height: cell.cy + ry - top, weight: 3 }
  })
  obstacles.push({ ...stage, height: stage.height * 0.32, weight: 8 })
  obstacles.push({ ...solids(layout)[0], weight: 2 })
  obstacles.push({
    x: size.width / 2 - 18 * coupleScale,
    y: floor - 24 * coupleScale,
    width: 36 * coupleScale,
    height: 24 * coupleScale,
    weight: 8,
  })

  const speaking = new Set(model.bubbles.visible.map((b) => b.guestId))
  ctx.font = `700 ${nameSize}px ${FONT}`
  const measure = (s: string) => ctx.measureText(s).width
  for (const actor of model.actors.values()) {
    const { x, y } = feet(actor, layout)
    anchors.set(actor.guest.id, { x, head: y - 23 * scale })
    obstacles.push({
      x: x - 8 * scale,
      y: y - 23 * scale,
      width: 16 * scale,
      height: 23 * scale + nameSize,
      weight: 1,
    })
    items.push({
      y,
      draw: () => {
        // idle: a slow bob out of step with the neighbours; walking: two-frame steps
        const bob = !actor.moving && Math.floor(timeMs / 600 + actor.guest.id) % 2 ? scale / 2 : 0
        const step = actor.moving && Math.floor(timeMs / 160) % 2 ? 1 : 0
        drawAvatar(ctx, actor.guest.avatar, x, y - bob, scale, step)
      },
    })
    const text = truncate(actor.guest.nickname, 150, measure)
    const keep = actor.nameRemaining > 0 || speaking.has(actor.guest.id)
    const width = measure(text)
    // someone at the edge of the floor keeps their whole name on the screen
    const nameX = Math.max(width / 2 + 2, Math.min(size.width - width / 2 - 2, x))
    const speaker = speaking.has(actor.guest.id)
    names.push({ text, x: nameX, y: y + 1, width, keep, speaker })
    if (speaker) {
      obstacles.push({ x: nameX - width / 2, y, width, height: nameSize * 1.4, weight: 8 })
    }
    bodies.push({ x: x - 6 * scale, y: y - 23 * scale, width: 12 * scale, height: 23 * scale })
  }
  items.sort((a, b) => a.y - b.y).forEach((item) => item.draw())

  // the notes are placed before the names are drawn: they are see-through, so a name left under one
  // would show among its words
  const cards = model.state.isPaused ? [] : placeCards(ctx, model, anchors, size, obstacles)
  const clear = names.filter(
    (name) =>
      name.speaker ||
      cards.every(
        ({ box }) =>
          Math.abs(name.x - box.x - box.width / 2) >= (name.width + box.width) / 2 ||
          name.y >= box.y + box.height ||
          name.y + nameSize <= box.y,
      ),
  )

  ctx.font = `700 ${nameSize}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  const shown = placeNames(uncrowdedNames(clear, bodies, nameSize), nameSize * 1.1)
  // a dark tab under each name reads on stone and lawn alike, and costs less than an outline
  for (const name of shown) {
    ctx.fillStyle = C.pill
    ctx.fillRect(name.x - name.width / 2 - 3, name.y - 1, name.width + 6, nameSize * 1.1 + 1)
    ctx.fillStyle = C.name
    ctx.fillText(name.text, name.x, name.y)
  }

  drawHellos(ctx, model, anchors, labels.hi)
  drawCards(ctx, cards)
}

/** A dark plaque with light lettering, centred on (`x`, `y`). */
function plaque(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  maxWidth: number,
): void {
  ctx.font = `800 ${size}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const width = Math.min(maxWidth, ctx.measureText(text).width) + size
  ctx.fillStyle = C.pill
  roundBox(ctx, { x: x - width / 2, y: y - size * 0.7, width, height: size * 1.4 }, size * 0.4)
  ctx.fillStyle = C.light
  ctx.fillText(text, x, y, maxWidth)
}

function feet({ position }: WallActor, { floor }: WorldLayout) {
  return { x: floor.x + position.x * floor.width, y: floor.y + position.y * floor.height }
}

function roundBox(ctx: CanvasRenderingContext2D, box: Box, radius: number): void {
  ctx.beginPath()
  ctx.roundRect(box.x, box.y, box.width, box.height, radius)
  ctx.fill()
}

function drawHellos(
  ctx: CanvasRenderingContext2D,
  model: WallModel,
  anchors: Map<number, Anchor>,
  text: string,
): void {
  ctx.font = `800 16px ${FONT}`
  const width = ctx.measureText(text).width + 16
  for (const [id, actor] of model.actors) {
    const anchor = anchors.get(id)
    if (!actor.hiRemaining || !anchor) continue
    ctx.fillStyle = C.light
    roundBox(ctx, { x: anchor.x - width / 2, y: anchor.head - 26, width, height: 24 }, 12)
    ctx.fillStyle = C.ink
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, anchor.x, anchor.head - 14)
  }
}

/**
 * The card and its tail as one outline, so the see-through fill is laid once and shows no seam. The
 * tail leaves from whichever side faces the speaker.
 */
function traceBubble(
  ctx: CanvasRenderingContext2D,
  box: Box,
  { x, head }: Anchor,
  radius: number,
): void {
  const right = box.x + box.width
  const bottom = box.y + box.height
  const side = x < box.x ? 'left' : x > right ? 'right' : head > bottom ? 'bottom' : null
  const edge = side ?? (head < box.y ? 'top' : 'bottom')
  const within = (value: number, from: number, size: number) =>
    Math.max(from + radius + 5, Math.min(from + size - radius - 5, value))
  const alongX = within(x, box.x, box.width)
  const alongY = within(head, box.y, box.height)

  ctx.beginPath()
  ctx.moveTo(box.x + radius, box.y)
  if (edge === 'top') {
    ctx.lineTo(alongX - 5, box.y)
    ctx.lineTo(x, head)
    ctx.lineTo(alongX + 5, box.y)
  }
  ctx.arcTo(right, box.y, right, bottom, radius)
  if (edge === 'right') {
    ctx.lineTo(right, alongY - 5)
    ctx.lineTo(x, head)
    ctx.lineTo(right, alongY + 5)
  }
  ctx.arcTo(right, bottom, box.x, bottom, radius)
  if (edge === 'bottom') {
    ctx.lineTo(alongX + 5, bottom)
    ctx.lineTo(x, head)
    ctx.lineTo(alongX - 5, bottom)
  }
  ctx.arcTo(box.x, bottom, box.x, box.y, radius)
  if (edge === 'left') {
    ctx.lineTo(box.x, alongY + 5)
    ctx.lineTo(x, head)
    ctx.lineTo(box.x, alongY - 5)
  }
  ctx.arcTo(box.x, box.y, right, box.y, radius)
  ctx.closePath()
}

interface Card {
  bubble: Bubble
  anchor: Anchor
  box: Box
  lines: string[]
  font: number
}

/**
 * Where each note goes this frame. Words only: who spoke is named under their feet, which stays up
 * for as long as the note does.
 */
function placeCards(
  ctx: CanvasRenderingContext2D,
  model: WallModel,
  anchors: Map<number, Anchor>,
  size: { width: number; height: number },
  obstacles: Obstacle[],
): Card[] {
  // compact, so a note hides as little of the room as it can and still reads across it
  const font = Math.round(Math.max(14, Math.min(28, size.height * 0.018)))
  const line = font * 1.2
  const pad = Math.round(font * PAD)
  const tail = 8
  const ring = font * RING
  // the countdown has a narrow column of its own in the top right corner
  const corner = ring * 2 + pad
  const taken: Box[] = []
  const placed: Card[] = []

  ctx.font = `700 ${font}px ${FONT}`
  const measure = (s: string) => ctx.measureText(s).width
  for (const bubble of model.bubbles.visible) {
    const anchor = anchors.get(bubble.guestId)
    if (!anchor) continue
    // narrow where the words allow; long notes, Chinese ones above all, get a wider card instead
    let lines: string[] = []
    for (const ems of [15, 20, 26]) {
      lines = wrapText(bubble.text, Math.min(font * ems, size.width * 0.6), measure)
      if (lines.length <= 3) break
    }
    const width = Math.max(...lines.map(measure)) + corner + pad * 2
    const height = pad * 2 + line * lines.length
    const from = { x: anchor.x, y: anchor.head - tail }
    const box = placeBubble(from, { width, height }, size, taken, obstacles, held.get(bubble))
    held.set(bubble, { x: box.x - from.x, y: box.y - from.y })
    taken.push(box)
    placed.push({ bubble, anchor, box, lines, font })
  }
  return placed
}

function drawCards(ctx: CanvasRenderingContext2D, cards: Card[]): void {
  // every card first, so no tail crosses another guest's words
  ctx.fillStyle = C.bubble
  ctx.strokeStyle = C.bubbleEdge
  ctx.lineWidth = 1
  for (const { anchor, box, font } of cards) {
    traceBubble(ctx, box, anchor, Math.round(font * PAD))
    ctx.fill()
    ctx.stroke()
  }

  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  for (const { bubble, box, lines, font } of cards) {
    const pad = Math.round(font * PAD)
    const ring = font * RING
    const centre = { x: box.x + box.width - pad - ring, y: box.y + pad + ring }
    drawCountdown(ctx, centre, ring, bubbleProgress(bubble.remaining))
    ctx.fillStyle = C.ink
    ctx.font = `700 ${font}px ${FONT}`
    lines.forEach((l, i) => ctx.fillText(l, box.x + pad, box.y + pad + font * 1.2 * i))
  }
}

/** A ring that empties as the bubble's time runs out. */
function drawCountdown(
  ctx: CanvasRenderingContext2D,
  centre: { x: number; y: number },
  radius: number,
  progress: number,
): void {
  const top = -Math.PI / 2
  ctx.lineWidth = radius * 0.45
  const arc = (share: number, colour: string) => {
    ctx.strokeStyle = colour
    ctx.beginPath()
    ctx.arc(centre.x, centre.y, radius, top, top + Math.PI * 2 * share)
    ctx.stroke()
  }
  arc(1, C.ringTrack)
  arc(progress, C.ringArc)
}
