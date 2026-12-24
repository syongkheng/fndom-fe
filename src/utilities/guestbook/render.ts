/** Canvas drawing for the wall. Guest text only ever goes through fillText. */
import { drawAmbient, prefersStill } from './ambient'
import { lanternArt } from './banquet'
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
import { drawPartner, type Pose } from './couple'
import { archBox, archLights, paintEntrance } from './entrance'
import {
  cheerOf,
  drawCheer,
  drawEffects,
  drawHeadline,
  drawProps,
  drawSpark,
  headlineY,
  makeWay,
  pen,
  sidle,
  type Say,
  type Show,
} from './festivities'
import { drawWater } from './fountain'
import { paintGarden, pavilionBox, pixel, poolArt, toArt } from './garden'
import { FONT, ribbon, roundBox, sign, STATIONERY } from './lettering'
import { coupleAt, marks, type Couple, type Marks } from './moments'
import { paintNight, type Lamp } from './night'
import { brush } from './paint'
import { pavilionLights } from './pavilion'
import { tableArt, vaseArt } from './tables'
import {
  centrepiece,
  crowdScale,
  lanterns,
  solids,
  tableRadius,
  type Cell,
  type WorldLayout,
} from './world'

export { FONT }

/** A fixed palette: the wall is a backdrop, whatever theme the app uses. */
const C = {
  light: '#f5d89a',
  shadow: STATIONERY.shadow,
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
  /** The words of a moment's headline. */
  say: Say
}

/** Where the day's moments happen on this screen, and its evening, each worked out once. */
const stages = new WeakMap<WorldLayout, Marks>()
const nights = new WeakMap<WorldLayout, HTMLCanvasElement | null>()

function marksOf(layout: WorldLayout): Marks {
  let found = stages.get(layout)
  if (!found) stages.set(layout, (found = marks(layout)))
  return found
}

/** Every lamp of the evening, in art pixels. */
function lamps(layout: WorldLayout, stage: Marks, width: number): Lamp[] {
  const u = pixel(layout)
  const lamp = (x: number, y: number, radius: number, strength = 1) => ({ x, y, radius, strength })
  const arch = toArt(archBox(layout), u)
  const pool = poolArt(layout)
  return [
    ...pavilionLights(toArt(pavilionBox(layout), u)).map(({ x, y }) => lamp(x, y, 11)),
    ...archLights(layout).map(({ x, y }) => lamp(x, y, 11)),
    ...lanterns(layout).map(({ x, y }) => lamp(x / u, y / u - 6, 22)),
    ...layout.cells.map(({ cx, cy, width: cell }) =>
      lamp(cx / u, cy / u - 4, Math.min(34, Math.max(14, (cell * 0.26) / u))),
    ),
    // the couple's light, the water, the reception and the signs
    lamp(stage.home.x, stage.home.y - 22, 64),
    lamp(pool.cx, pool.cy - 10, pool.rx * 1.3, 0.6),
    lamp(stage.cake.x, stage.cake.y - 24, 26),
    lamp(stage.tower.x, stage.tower.y - 24, 26),
    // and a long one on the ribbon with their names
    { ...lamp(width / u / 2, layout.floor.y / u - 7, 19, 1.3), spread: 5, warmth: 0.3 },
    lamp(arch.x + arch.width / 2, arch.y + arch.height * 0.7, 36),
  ]
}

function nightOf(
  layout: WorldLayout,
  stage: Marks,
  { width, height }: { width: number; height: number },
): HTMLCanvasElement | null {
  let night = nights.get(layout)
  if (night !== undefined) return night
  const u = pixel(layout)
  const roof = toArt(pavilionBox(layout), u)
  night = paintNight(
    Math.ceil(width / u),
    Math.ceil(height / u),
    lamps(layout, stage, width),
    (layout.floor.y / u) * 0.36,
    { ...roof, y: roof.y - 18 },
  )
  nights.set(layout, night)
  return night
}

/** The bride and groom, on the scenery's grid. They hold their eyes open for the camera. */
function drawCouple(
  ctx: CanvasRenderingContext2D,
  couple: Couple,
  u: number,
  timeMs: number,
  posing: boolean,
) {
  const p = pen(ctx, u)
  const { bride, groom } = couple
  for (const { x, y } of [groom, bride]) {
    p(C.shadow, x - 10, y - 1, 20, 2)
    p(C.shadow, x - 7, y + 1, 14, 1)
  }
  // each blinks now and then, out of step
  const blink = (offset: number, every: number) => !posing && (timeMs + offset) % every < 140
  for (const [who, partner, shut] of [
    ['groom', groom, blink(1700, 5300)],
    ['bride', bride, blink(0, 4100)],
  ] as const) {
    const pose: Pose = { ...partner.pose, blink: shut }
    drawPartner(ctx, who, pose, partner.x, partner.y, u, partner.turned)
  }
}

/** Where each bubble sits from its speaker, for as long as it is up. */
const held = new WeakMap<Bubble, { x: number; y: number }>()

/** How far each guest has stepped out of the couple's way, in art pixels, and when that was. */
const aside = new WeakMap<WallActor, { by: number; at: number }>()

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
  const { director } = model
  const scale = crowdScale(layout, model.actors.size)
  const u = pixel(layout)
  const still = prefersStill()
  const stageMarks = marksOf(layout)
  const anyone = director.catcher !== null
  const couple = coupleAt(director.moment, director.elapsed, stageMarks, still, anyone)
  const show: Show = {
    ctx,
    u,
    size,
    director,
    marks: stageMarks,
    couple,
    ground: layout.floor.y / u,
    still,
    timeMs,
  }

  drawWater(ctx, poolArt(layout), u, still ? 0 : timeMs)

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

  // the couple's names, on a ribbon at the foot of their steps
  // type follows the narrower side, so a tall screen is not all lettering
  const titleSize = Math.round(Math.max(18, Math.min(stage.height * 0.12, stage.width * 0.06)))
  // on a strip too short for them to stand clear above it, it drops below their feet
  const titleY = Math.max(
    layout.floor.y - titleSize * 0.78,
    stageMarks.home.y * u + titleSize * 0.7,
  )
  ribbon(ctx, model.state.title, size.width / 2, titleY, titleSize, stage.width * 0.8)

  const items: { y: number; draw: () => void }[] = cells.map((cell, table) => ({
    y: cell.cy,
    draw: () => drawTable(ctx, cell, table, u),
  }))
  const lantern = lanternArt()
  if (lantern) {
    for (const { x, y } of lanterns(layout)) {
      const left = (Math.round(x / u) - 5) * u
      const top = (Math.round(y / u) - 13) * u
      const draw = () => ctx.drawImage(lantern, left, top, lantern.width * u, lantern.height * u)
      items.push({ y, draw })
    }
  }
  items.push({
    y: Math.max(couple.bride.y, couple.groom.y) * u,
    draw: () => {
      drawCouple(ctx, couple, u, timeMs, still || director.moment === 'photo')
      drawProps(show)
    },
  })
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
  // while a moment plays, the couple and what they are using are what the room is watching: a note
  // already up moves off them too
  const watched = director.moment !== null
  for (const { x, y } of [couple.bride, couple.groom]) {
    const top = (y - 46) * u
    const body = { x: (x - 14) * u, y: top, width: 28 * u, height: 46 * u }
    obstacles.push({ ...body, weight: watched ? 60 : 8, firm: watched })
    // nor straight above them, where a note's tail would run down through their faces
    const above = { x: (x - 8) * u, y: 0, width: 16 * u, height: top }
    if (watched) obstacles.push({ ...above, weight: 60, firm: true })
  }
  const table =
    director.moment === 'cake'
      ? stageMarks.cake
      : director.moment === 'toast'
        ? stageMarks.tower
        : null
  if (table) {
    const box = { x: (table.x - 18) * u, y: (table.y - 50) * u, width: 36 * u, height: 50 * u }
    obstacles.push({ ...box, weight: 60, firm: true })
  }
  const sparklers: { id: number; x: number; head: number }[] = []
  const speaking = new Set(model.bubbles.visible.map((b) => b.guestId))
  ctx.font = `700 ${nameSize}px ${FONT}`
  const measure = (s: string) => ctx.measureText(s).width
  for (const actor of model.actors.values()) {
    const { id } = actor.guest
    const spot = feet(actor, layout)
    // nobody walks in, and so nobody has to step aside, for a screen asking for less motion
    const wanted = still ? 0 : makeWay(director, stageMarks, spot.x / u, spot.y / u) - spot.x / u
    const last = aside.get(actor)
    const by = last ? sidle(last.by, wanted, timeMs - last.at) : 0
    aside.set(actor, { by, at: timeMs })
    const x = spot.x + by * u
    const { y } = spot
    // their legs move while they are on their way aside, or back
    const stepping = !!last && Math.abs(by - last.by) > 0.05
    const cheer = cheerOf(director, id, still)
    anchors.set(id, { x, head: y - (23 + cheer.lift) * scale })
    if (cheer.raise === 'sparkler') sparklers.push({ id, x, head: y - (23 + cheer.lift) * scale })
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
        const walking = actor.moving || stepping
        const bob = !walking && Math.floor(timeMs / 600 + id) % 2 ? scale / 2 : 0
        const step = walking && Math.floor(timeMs / 160) % 2 ? 1 : 0
        const up = bob + cheer.lift * scale
        groundShadow(ctx, x, y, scale)
        drawAvatar(ctx, actor.guest.avatar, x, y - up, scale, step)
        if (!cheer.raise && !cheer.heart) return
        const head = (y - up - 23 * scale) / scale
        drawCheer(pen(ctx, scale), cheer, x / scale, head, timeMs, id)
      },
    })
    const text = truncate(actor.guest.nickname, nameSize * 10, measure)
    const keep = actor.nameRemaining > 0 || speaking.has(id)
    // the tab and a gap, so neighbours' names never run together
    const width = measure(text) + TAB * 2 + 2
    // someone at the edge of the floor keeps their whole name on the screen
    const nameX = Math.max(width / 2 + 2, Math.min(size.width - width / 2 - 2, x))
    const speaker = speaking.has(id)
    names.push({ text, x: nameX, y: y + 1, width, keep, speaker })
    if (speaker) {
      obstacles.push({ x: nameX - width / 2, y, width, height: nameSize * 1.4, weight: 8 })
    }
    bodies.push({ x: x - 6 * scale, y: y - 23 * scale, width: 12 * scale, height: 23 * scale })
  }
  items.sort((a, b) => a.y - b.y).forEach((item) => item.draw())

  if (director.dusk > 0) {
    const night = nightOf(layout, stageMarks, size)
    if (night) {
      ctx.globalAlpha = director.dusk
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(night, 0, 0, night.width * u, night.height * u)
      ctx.globalAlpha = 1
    }
  }
  ctx.imageSmoothingEnabled = false
  for (const { id, x, head } of sparklers) {
    drawSpark(ctx, scale, x / scale, head / scale, still ? 0 : timeMs, id)
  }
  drawAmbient(ctx, layout, size, timeMs, director.dusk)
  const caught = director.catcher === null ? undefined : anchors.get(director.catcher)
  drawEffects(show, caught ? { x: caught.x / u, y: caught.head / u - 4 } : null)
  const headline = headlineY(layout.floor, caught?.head)
  // notes keep clear of the headline while a moment plays
  if (director.moment) {
    const height = layout.floor.height * 0.12
    const band = { x: size.width * 0.1, y: headline - height / 2, width: size.width * 0.8 }
    obstacles.push({ ...band, height, weight: 6 })
  }

  // the notes are placed before the names are drawn: they are see-through, so a name left under one
  // would show among its words
  const quiet = model.state.isPaused || director.holdsNotes
  const cards = quiet ? [] : placeCards(ctx, model, anchors, size, obstacles, scale)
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
  const catcher = director.catcher === null ? undefined : model.actors.get(director.catcher)
  drawHeadline(
    show,
    { say: labels.say, title: model.state.title, catcherName: catcher?.guest.nickname ?? null },
    headline,
  )
}

function feet({ position }: WallActor, { floor }: WorldLayout) {
  return { x: floor.x + position.x * floor.width, y: floor.y + position.y * floor.height }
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
