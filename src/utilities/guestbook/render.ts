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
import { drawVase } from './vase'
import { centrepiece, crowdScale, tableRadius, type Cell, type WorldLayout } from './world'

export const FONT = "'Nunito', 'Noto Sans SC', 'PingFang SC', system-ui, sans-serif"

/** A fixed, muted evening palette: the wall is a backdrop, whatever theme the app uses. */
const C = {
  sky: '#161426',
  skyLow: '#221d33',
  floor: '#2a2338',
  floorLine: '#342b45',
  stage: '#4a3448',
  stageEdge: '#c9a46a',
  light: '#f5d89a',
  cloth: '#b9aec6',
  clothShade: '#8d829e',
  ink: '#1d1a22',
  name: '#e9e2f2',
  bubble: '#fbf4e8',
  bubbleName: '#9a4a63',
  ringTrack: '#dcc6ac',
  ringArc: '#c4361f',
}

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
  const { stage } = layout
  const sky = ctx.createLinearGradient(0, 0, 0, height)
  sky.addColorStop(0, C.sky)
  sky.addColorStop(1, C.skyLow)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, width, height)

  const floorTop = stage.y + stage.height * 0.62
  ctx.fillStyle = C.floor
  ctx.fillRect(0, floorTop, width, height - floorTop)
  ctx.fillStyle = C.floorLine
  const plank = Math.max(24, Math.round(height / 18))
  for (let y = floorTop + plank; y < height; y += plank) ctx.fillRect(0, y, width, 2)

  ctx.fillStyle = C.stage
  ctx.fillRect(stage.x, floorTop - stage.height * 0.12, stage.width, stage.height * 0.46)
  ctx.fillStyle = C.stageEdge
  ctx.fillRect(stage.x, floorTop + stage.height * 0.34, stage.width, 4)

  drawEntrance(ctx, layout)

  // strings of fairy lights across the top
  ctx.fillStyle = C.light
  const span = width / 6
  for (let x = 0; x <= width; x += 18) {
    const sag = Math.sin(((x % span) / span) * Math.PI) * height * 0.03
    ctx.globalAlpha = 0.55
    ctx.fillRect(x, 6 + sag, 3, 3)
  }
  ctx.globalAlpha = 1
}

/** Scenery: nobody is assigned to a table, so none is numbered. */
function drawTable(ctx: CanvasRenderingContext2D, cell: Cell, table: number): void {
  const { rx, ry } = tableRadius(cell)
  const ellipse = (y: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(cell.cx, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ellipse(cell.cy + ry * 0.35, C.clothShade)
  ellipse(cell.cy, C.cloth)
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

  const door = layout.entrance
  ctx.fillStyle = C.light
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `800 ${Math.round(Math.max(14, door.height * 0.18))}px ${FONT}`
  const arch = archBox(layout)
  ctx.fillText(
    labels.entrance,
    arch.x + arch.width / 2,
    door.y + door.height * 0.74,
    arch.width / 2,
  )

  // the couple on the stage, with the title above them
  const coupleScale = Math.max(2, Math.round(stage.height / 48))
  const floor = stage.y + stage.height * 0.86
  const breath = Math.floor(timeMs / 700) % 2
  drawAvatar(ctx, BRIDE, size.width / 2 - 9 * coupleScale, floor - breath, coupleScale)
  drawAvatar(ctx, GROOM, size.width / 2 + 9 * coupleScale, floor - (1 - breath), coupleScale)
  ctx.fillStyle = C.light
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.font = `800 ${Math.round(Math.max(18, stage.height * 0.16))}px ${FONT}`
  ctx.fillText(model.state.title, size.width / 2, stage.y + stage.height * 0.08, stage.width)

  const items: { y: number; draw: () => void }[] = cells.map((cell, table) => ({
    y: cell.cy,
    draw: () => drawTable(ctx, cell, table),
  }))
  const anchors = new Map<number, Anchor>()
  // nicknames go on top of everything, so no table cuts one in half
  const names: NameTag[] = []
  const bodies: Box[] = []
  const nameSize = Math.max(10, Math.min(16, size.height * 0.016))
  // what speech bubbles keep clear of where there is room: the title, couple, tables, flowers and guests
  const obstacles: Obstacle[] = cells.map((cell) => {
    const { rx, ry } = tableRadius(cell)
    const top = Math.min(cell.cy - ry, centrepiece(cell).y)
    return { x: cell.cx - rx, y: top, width: rx * 2, height: cell.cy + ry - top, weight: 3 }
  })
  obstacles.push({ ...stage, height: stage.height * 0.32, weight: 3 })
  obstacles.push({
    x: size.width / 2 - 18 * coupleScale,
    y: floor - 24 * coupleScale,
    width: 36 * coupleScale,
    height: 24 * coupleScale,
    weight: 3,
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
    names.push({ text, x, y: y + 1, width: measure(text), keep })
    bodies.push({ x: x - 6 * scale, y: y - 23 * scale, width: 12 * scale, height: 23 * scale })
  }
  items.sort((a, b) => a.y - b.y).forEach((item) => item.draw())

  ctx.font = `700 ${nameSize}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = C.name
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  for (const name of placeNames(uncrowdedNames(names, bodies, nameSize), nameSize * 1.1)) {
    ctx.strokeText(name.text, name.x, name.y)
    ctx.fillText(name.text, name.x, name.y)
  }

  drawHellos(ctx, model, anchors, labels.hi)
  if (!model.state.isPaused) drawBubbles(ctx, model, anchors, size, obstacles)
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

/** Towards the speaker, from whichever side of the box faces them. */
function drawTail(ctx: CanvasRenderingContext2D, box: Box, { x, head }: Anchor): void {
  const within = (value: number, from: number, size: number) =>
    Math.max(from + 16, Math.min(from + size - 16, value))
  ctx.beginPath()
  if (x < box.x || x > box.x + box.width) {
    const edge = x < box.x ? box.x + 2 : box.x + box.width - 2
    const base = within(head, box.y, box.height)
    ctx.moveTo(edge, base - 10)
    ctx.lineTo(edge, base + 10)
  } else {
    const edge = head > box.y + box.height / 2 ? box.y + box.height - 2 : box.y + 2
    const base = within(x, box.x, box.width)
    ctx.moveTo(base - 10, edge)
    ctx.lineTo(base + 10, edge)
  }
  ctx.lineTo(x, head)
  ctx.fill()
}

function drawBubbles(
  ctx: CanvasRenderingContext2D,
  model: WallModel,
  anchors: Map<number, Anchor>,
  size: { width: number; height: number },
  obstacles: Obstacle[],
): void {
  const font = Math.round(Math.max(16, Math.min(34, size.height * 0.022)))
  const maxText = Math.max(220, Math.min(size.width * 0.22, font * 16))
  const line = font * 1.3
  const pad = font * 0.7
  const tail = 14
  const ring = font * 0.38
  const ringSpace = ring * 2 + pad
  const head = line
  const taken: Box[] = []
  const placed: { bubble: Bubble; anchor: Anchor; box: Box; name: string; lines: string[] }[] = []

  for (const bubble of model.bubbles.visible) {
    const anchor = anchors.get(bubble.guestId)
    const actor = model.actors.get(bubble.guestId)
    if (!anchor || !actor) continue
    const measure = (s: string) => ctx.measureText(s).width
    ctx.font = `800 ${font * 0.8}px ${FONT}`
    // the countdown sits after the name
    const name = truncate(actor.guest.nickname, maxText - ringSpace, measure)
    const nameWidth = measure(name) + ringSpace
    ctx.font = `700 ${font}px ${FONT}`
    const lines = wrapText(bubble.text, maxText, measure)
    const width = Math.max(nameWidth, ...lines.map(measure)) + pad * 2
    const height = pad * 2 + head + line * lines.length
    const from = { x: anchor.x, y: anchor.head - tail }
    const box = placeBubble(from, { width, height }, size, taken, obstacles, held.get(bubble))
    held.set(bubble, { x: box.x - from.x, y: box.y - from.y })
    taken.push(box)
    placed.push({ bubble, anchor, box, name, lines })
  }

  // every tail first, so none crosses another guest's words
  ctx.fillStyle = C.bubble
  for (const { anchor, box } of placed) drawTail(ctx, box, anchor)

  for (const { bubble, box, name, lines } of placed) {
    ctx.textAlign = 'left'
    ctx.textBaseline = 'middle'
    ctx.fillStyle = C.bubble
    roundBox(ctx, box, pad)

    ctx.fillStyle = C.bubbleName
    ctx.font = `800 ${font * 0.8}px ${FONT}`
    ctx.fillText(name, box.x + pad, box.y + pad + head / 2)
    const centre = { x: box.x + box.width - pad - ring, y: box.y + pad + head / 2 }
    drawCountdown(ctx, centre, ring, bubbleProgress(bubble.remaining))
    ctx.textBaseline = 'top'
    ctx.fillStyle = C.ink
    ctx.font = `700 ${font}px ${FONT}`
    lines.forEach((l, i) => ctx.fillText(l, box.x + pad, box.y + pad + head + line * i))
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
