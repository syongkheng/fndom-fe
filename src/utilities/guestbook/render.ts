/** Canvas drawing for the wall. Guest text only ever goes through fillText. */
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { drawAmbient, prefersStill } from './ambient'
import {
  bubbleProgress,
  placeBubble,
  placeNames,
  tailEdge,
  uncrowdedNames,
  type Box,
  type Bubble,
  type NameTag,
  type Obstacle,
} from './bubbles'
import { drawAvatar } from './sprite'
import { truncate, wrapText } from './text'
import type { WallActor, WallModel } from './wallModel'
import { archBox, paintEntrance } from './entrance'
import { drawWater } from './fountain'
import { paintGarden, pixel, poolArt } from './garden'
import { brush } from './paint'
import { tableArt, vaseArt } from './tables'
import { centrepiece, crowdScale, solids, tableRadius, type Cell, type WorldLayout } from './world'

export const FONT = "'Nunito', 'Noto Sans SC', 'PingFang SC', system-ui, sans-serif"
/** The couple's title is set like their stationery, in a serif the device already has. */
const TITLE_FONT = "Georgia, 'Times New Roman', 'Songti SC', 'Noto Serif SC', serif"

/** A fixed palette: the wall is a backdrop, whatever theme the app uses. */
const C = {
  light: '#f5d89a',
  paper: '#fbf1d6',
  paperShade: '#d9c398',
  gilt: '#c9a45c',
  script: '#4a3526',
  shadow: 'rgba(16, 30, 38, 0.3)',
  ink: '#1d241f',
  pill: 'rgba(22, 38, 36, 0.8)',
  name: '#f6f1e4',
  bubble: 'rgba(251, 244, 232, 0.75)',
  bubbleEdge: 'rgba(74, 68, 56, 0.75)',
  ringTrack: '#c2a886',
  ringArc: '#c4361f',
}

/** Room either side of a name on its dark tab. */
const TAB = 4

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
  const u = pixel(layout)
  const art = document.createElement('canvas')
  art.width = Math.ceil(width / u)
  art.height = Math.ceil(height / u)
  const small = art.getContext('2d')
  if (!small) return
  const b = brush(small)
  paintGarden(b, layout, art.width, art.height)
  paintEntrance(b, layout, art.width)
  grade(small, art.width, art.height)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(art, 0, 0, art.width * u, art.height * u)
}

/** A late-afternoon wash: warm where the sun comes from, cool in the far corner, dim at the edges. */
function grade(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const sun = ctx.createLinearGradient(0, 0, width, height)
  sun.addColorStop(0, 'rgba(255, 190, 90, 0.5)')
  sun.addColorStop(0.55, 'rgba(255, 214, 150, 0.04)')
  sun.addColorStop(1, 'rgba(28, 52, 110, 0.6)')
  ctx.globalCompositeOperation = 'soft-light'
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'source-over'
  const x = width / 2
  const y = height / 2
  const edge = ctx.createRadialGradient(x, y, height * 0.48, x, y, Math.hypot(x, y))
  edge.addColorStop(0, 'rgba(10, 26, 38, 0)')
  edge.addColorStop(1, 'rgba(10, 26, 38, 0.36)')
  ctx.fillStyle = edge
  ctx.fillRect(0, 0, width, height)
}

/** Scenery: nobody is assigned to a table, so none is numbered. */
function drawTable(ctx: CanvasRenderingContext2D, cell: Cell, table: number, u: number): void {
  const { rx, ry } = tableRadius(cell)
  // held to a size people could sit at, however few tables there are
  const wide = Math.max(3, Math.min(30, Math.round(rx / u)))
  const deep = Math.max(2, Math.min(18, Math.round(ry / u)))
  const art = tableArt(wide, deep)
  if (art) {
    const x = (Math.round(cell.cx / u) - art.cx) * u
    const y = (Math.round(cell.cy / u) - art.cy) * u
    ctx.drawImage(art.image, x, y, art.image.width * u, art.image.height * u)
  }
  // the vase keeps to the room reserved for it, however coarse the scenery's grid is
  const { x, y, scale } = centrepiece(cell)
  const vase = vaseArt(table)
  if (!vase) return
  ctx.drawImage(vase, x - scale, y - scale, vase.width * scale, vase.height * scale)
}

/** A soft patch under someone's feet, in sprite pixels of size `scale`. */
function groundShadow(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number): void {
  ctx.fillStyle = C.shadow
  ctx.fillRect(x - scale * 6, y - scale, scale * 12, scale * 2)
  ctx.fillRect(x - scale * 4, y + scale, scale * 8, scale)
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
  const u = pixel(layout)

  drawWater(ctx, poolArt(layout), u, prefersStill() ? 0 : timeMs)

  const door = layout.entrance
  const arch = archBox(layout)
  sign(
    ctx,
    labels.entrance,
    arch.x + arch.width / 2,
    door.y + door.height * 0.74,
    Math.round(Math.max(14, Math.min(door.height * 0.18, arch.width * 0.1))),
    arch.width / 2,
  )

  // the couple on the stage, with their names on a ribbon below them
  // type follows the narrower side, so a tall screen is not all lettering
  const titleSize = Math.round(Math.max(18, Math.min(stage.height * 0.12, stage.width * 0.06)))
  const titleY = layout.floor.y - titleSize * 0.78
  ribbon(ctx, model.state.title, size.width / 2, titleY, titleSize, stage.width * 0.8)
  const coupleScale = Math.max(2, Math.round(stage.height / 48))
  const floor = stage.y + stage.height * 0.88
  const breath = Math.floor(timeMs / 700) % 2
  for (const side of [-1, 1]) {
    groundShadow(ctx, size.width / 2 + side * 9 * coupleScale, floor, coupleScale)
  }
  drawAvatar(ctx, BRIDE, size.width / 2 - 9 * coupleScale, floor - breath, coupleScale)
  drawAvatar(ctx, GROOM, size.width / 2 + 9 * coupleScale, floor - (1 - breath), coupleScale)

  const items: { y: number; draw: () => void }[] = cells.map((cell, table) => ({
    y: cell.cy,
    draw: () => drawTable(ctx, cell, table, u),
  }))
  const anchors = new Map<number, Anchor>()
  // nicknames go on top of everything, so no table cuts one in half
  const names: (NameTag & { speaker: boolean })[] = []
  const bodies: Box[] = []
  const nameSize = Math.max(10, Math.min(22, size.height * 0.016, size.width * 0.015))
  // what speech bubbles keep clear of where there is room: the title, couple, tables, flowers and guests
  const obstacles: Obstacle[] = cells.map((cell) => {
    const { rx, ry } = tableRadius(cell)
    const top = Math.min(cell.cy - ry, centrepiece(cell).y)
    return { x: cell.cx - rx, y: top, width: rx * 2, height: cell.cy + ry - top, weight: 3 }
  })
  obstacles.push({ ...stage, y: titleY - titleSize, height: titleSize * 2, weight: 4 })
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
        groundShadow(ctx, x, y, scale)
        drawAvatar(ctx, actor.guest.avatar, x, y - bob, scale, step)
      },
    })
    const text = truncate(actor.guest.nickname, nameSize * 10, measure)
    const keep = actor.nameRemaining > 0 || speaking.has(actor.guest.id)
    // the tab and a gap, so neighbours' names never run together
    const width = measure(text) + TAB * 2 + 2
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
  drawAmbient(ctx, layout, size, timeMs)

  // the notes are placed before the names are drawn: they are see-through, so a name left under one
  // would show among its words
  const cards = model.state.isPaused ? [] : placeCards(ctx, model, anchors, size, obstacles, scale)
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
    const tab = { x: name.x - name.width / 2 + 1, y: name.y - 1, width: name.width - 2 }
    roundBox(ctx, { ...tab, height: nameSize * 1.1 + 1 }, 4)
    ctx.fillStyle = C.name
    ctx.fillText(name.text, name.x, name.y)
  }

  drawHellos(ctx, model, anchors, labels.hi)
  drawCards(ctx, cards)
}

/** The title on a cream ribbon with forked tails, centred on (`x`, `y`). */
function ribbon(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  maxWidth: number,
): void {
  ctx.font = `700 ${size}px ${TITLE_FONT}`
  // a long title is set smaller before it is ever squeezed
  const fit = Math.max(0.6, Math.min(1, maxWidth / ctx.measureText(text).width))
  ctx.font = `700 ${Math.round(size * fit)}px ${TITLE_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const width = Math.min(maxWidth, ctx.measureText(text).width) + size * 1.6
  const height = size * 1.5
  const top = y - height / 2
  const drop = size * 0.34
  // the tails hang a little lower, behind the face
  ctx.fillStyle = C.paperShade
  for (const side of [-1, 1]) {
    const inner = x + side * (width / 2 - size * 0.6)
    const outer = x + side * (width / 2 + size)
    ctx.beginPath()
    ctx.moveTo(inner, top + drop)
    ctx.lineTo(outer, top + drop)
    ctx.lineTo(outer - side * size * 0.45, top + drop + height / 2)
    ctx.lineTo(outer, top + drop + height)
    ctx.lineTo(inner, top + drop + height)
    ctx.fill()
  }
  ctx.fillStyle = C.shadow
  ctx.fillRect(x - width / 2 + 3, top + 4, width, height)
  ctx.fillStyle = C.paper
  ctx.fillRect(x - width / 2, top, width, height)
  ctx.fillStyle = C.gilt
  ctx.fillRect(x - width / 2 + 5, top + 4, width - 10, 2)
  ctx.fillRect(x - width / 2 + 5, top + height - 6, width - 10, 2)
  ctx.fillStyle = C.script
  ctx.fillText(text, x, y + 1, maxWidth)
}

/** A small cream sign with a gilt edge, centred on (`x`, `y`). */
function sign(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  size: number,
  maxWidth: number,
): void {
  ctx.font = `700 ${size}px ${TITLE_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const width = Math.min(maxWidth, ctx.measureText(text).width) + size * 1.2
  const height = size * 1.45
  ctx.fillStyle = C.gilt
  roundBox(ctx, { x: x - width / 2, y: y - height / 2, width, height }, size * 0.35)
  ctx.fillStyle = C.paper
  const face = { x: x - width / 2 + 2, y: y - height / 2 + 2, width: width - 4, height: height - 4 }
  roundBox(ctx, face, size * 0.3)
  ctx.fillStyle = C.script
  ctx.fillText(text, x, y + 1, maxWidth)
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
  const edge = tailEdge(box, x, head)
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
  scale: number,
): Card[] {
  // compact, so a note hides as little of the room as it can and still reads across it
  const font = Math.round(Math.max(14, Math.min(28, size.height * 0.018, size.width * 0.018)))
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
    // covering your own speaker is the worst place of all
    const face = { x: anchor.x - 7 * scale, y: anchor.head, width: 14 * scale, height: 12 * scale }
    const avoid = [...obstacles, { ...face, weight: 150 }]
    const box = placeBubble(from, { width, height }, size, taken, avoid, held.get(bubble))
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
