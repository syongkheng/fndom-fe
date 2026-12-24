/** Canvas drawing for the wall. Guest text only ever goes through fillText. */
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import {
  bubbleProgress,
  placeBubble,
  placeNames,
  type Box,
  type Bubble,
  type NameTag,
  type Obstacle,
} from './bubbles'
import { drawAvatar } from './sprite'
import { truncate, wrapText } from './text'
import type { WallActor, WallModel } from './wallModel'
import type { Cell, WorldLayout } from './world'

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
  rug: '#3d2c42',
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

  // the way in: a rug with a doorpost at each end
  const door = layout.entrance
  ctx.fillStyle = C.rug
  ctx.beginPath()
  ctx.roundRect(door.x, door.y, door.width, door.height, [18, 18, 0, 0])
  ctx.fill()
  ctx.fillStyle = C.stageEdge
  ctx.fillRect(door.x + 6, door.y, 5, door.height)
  ctx.fillRect(door.x + door.width - 11, door.y, 5, door.height)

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

/** Narrow cells: just the table number, and no nicknames (bubbles still name the speaker). */
const ROOMY_CELL = 200

const tableRadius = (cell: Cell) => {
  const rx = cell.width * 0.19
  return { rx, ry: Math.min(cell.height * 0.14, rx * 0.6) }
}

function drawTable(ctx: CanvasRenderingContext2D, cell: Cell, label: string): void {
  const { rx, ry } = tableRadius(cell)
  const ellipse = (y: number, color: string) => {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(cell.cx, y, rx, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ellipse(cell.cy + ry * 0.35, C.clothShade)
  ellipse(cell.cy, C.cloth)
  ctx.fillStyle = C.ink
  ctx.font = `800 ${Math.max(11, Math.min(22, ry * 0.9))}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(label, cell.cx, cell.cy, rx * 1.8)
}

export interface FrameLabels {
  table: (n: number) => string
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
  const { scale, stage, cells } = layout
  const crowd = new Map<number, number>()
  for (const { table } of model.actors.values()) crowd.set(table, (crowd.get(table) ?? 0) + 1)

  const door = layout.entrance
  ctx.fillStyle = C.light
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.font = `800 ${Math.round(Math.max(14, door.height * 0.24))}px ${FONT}`
  ctx.fillText(labels.entrance, door.x + 24, door.y + door.height / 2, door.width * 0.14)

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

  const items: { y: number; draw: () => void }[] = cells.map((cell) => ({
    y: cell.cy,
    draw: () =>
      drawTable(
        ctx,
        cell,
        cell.width < ROOMY_CELL ? String(cell.tableNo) : labels.table(cell.tableNo),
      ),
  }))
  const anchors = new Map<number, Anchor>()
  // nicknames go on top of everything, so no table cuts one in half
  const names: NameTag[] = []
  const nameSize = Math.max(10, Math.min(16, (cells[0]?.height ?? 0) * 0.065))
  // what speech bubbles keep clear of where there is room: the title, couple, table numbers and guests
  const obstacles: Obstacle[] = cells.map((cell) => {
    const { rx, ry } = tableRadius(cell)
    return { x: cell.cx - rx, y: cell.cy - ry, width: rx * 2, height: ry * 2, weight: 3 }
  })
  obstacles.push({ ...stage, height: stage.height * 0.32, weight: 3 })
  obstacles.push({
    x: size.width / 2 - 18 * coupleScale,
    y: floor - 24 * coupleScale,
    width: 36 * coupleScale,
    height: 24 * coupleScale,
    weight: 3,
  })

  for (const actor of model.actors.values()) {
    const cell = cells[actor.table - 1]
    if (actor.table && !cell) continue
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
    // a crowd too thick for names: bubbles still say who is speaking
    const roomy = cell
      ? cell.width >= ROOMY_CELL && (crowd.get(actor.table) ?? 0) <= 12
      : (crowd.get(actor.table) ?? 0) <= 30
    if (roomy) {
      ctx.font = `700 ${nameSize}px ${FONT}`
      const measure = (s: string) => ctx.measureText(s).width
      const text = truncate(actor.guest.nickname, cell ? cell.width * 0.6 : 150, measure)
      names.push({ text, x, y: y + 1, width: measure(text) })
    }
  }
  items.sort((a, b) => a.y - b.y).forEach((item) => item.draw())

  ctx.font = `700 ${nameSize}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  ctx.fillStyle = C.name
  ctx.strokeStyle = C.ink
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  for (const name of placeNames(names, nameSize * 1.1)) {
    ctx.strokeText(name.text, name.x, name.y)
    ctx.fillText(name.text, name.x, name.y)
  }

  drawHellos(ctx, model, anchors, labels.hi)
  if (!model.state.isPaused) drawBubbles(ctx, model, anchors, size, obstacles)
}

function feet(actor: WallActor, { cells, floor }: WorldLayout) {
  const cell = cells[actor.table - 1]
  const { x, y } = actor.position
  return cell
    ? { x: cell.cx + x * cell.width, y: cell.cy + y * cell.height }
    : { x: floor.x + x * floor.width, y: floor.y + y * floor.height }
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
  // big enough to read across a room
  const ring = font * 0.75
  const ringSpace = ring * 2 + pad
  const head = Math.max(line, ring * 2.4)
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
  for (const { anchor, box } of placed) {
    // towards the speaker, from whichever side of the box faces them
    const fromBottom = anchor.head > box.y + box.height / 2
    const edge = fromBottom ? box.y + box.height - 2 : box.y + 2
    const base = Math.max(box.x + 16, Math.min(box.x + box.width - 16, anchor.x))
    ctx.beginPath()
    ctx.moveTo(base - 10, edge)
    ctx.lineTo(base + 10, edge)
    ctx.lineTo(anchor.x, anchor.head)
    ctx.fill()
  }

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
