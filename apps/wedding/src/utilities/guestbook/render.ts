/** Canvas drawing for the wall. Guest text only ever goes through fillText. */
import { HOP_MS } from '@/constants/Guestbook'
import { drawAmbient, prefersStill } from './ambient'
import { lanternArt } from './banquet'
import {
  bubbleProgress,
  clearOfNotes,
  placeBubble,
  placeNames,
  placeUnder,
  tailEdge,
  uncrowdedNames,
  type Box,
  type Bubble,
  type NameTag,
  type Obstacle,
} from './bubbles'
import { drawAvatar, PERSON, type Stance } from './sprite'
import { truncate, wrapText } from './text'
import { isExtra, type WallActor, type WallModel } from './wallModel'
import { COUPLE_HEIGHT, COUPLE_WIDTH, drawPartner, type Pose } from './couple'
import { archBox, archLights, paintEntrance } from './entrance'
import {
  cheerOf,
  drawCake,
  drawCheer,
  drawEffects,
  drawHeadline,
  drawProps,
  drawSpark,
  pen,
  type Cheer,
  type Say,
  type Show,
} from './festivities'
import { paintGarden, pavilionBox, pixel, toArt } from './garden'
import { ICON_SIZE, iconPixels } from './icons'
import { FONT, roundBox, sign, STATIONERY } from './lettering'
import {
  cakeAt,
  cakeStop,
  coupleAlpha,
  coupleArea,
  coupleNow,
  marks,
  type Couple,
  type Marks,
} from './moments'
import { departure } from './farewell'
import { paintNight, type Lamp } from './night'
import { brush, stamp } from './paint'
import { pavilionLights } from './pavilion'
import { drawPonds, ponds } from './pond'
import { tableArt, vaseArt } from './tables'
import {
  CARPET,
  centrepiece,
  crowdScale,
  lanterns,
  namesRibbon,
  noteSize,
  tableRadius,
  wayOut,
  type Area,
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

/** How high a jump goes, in sprite pixels. */
const HOP_HEIGHT = 6

/** A note's padding and countdown radius, in font sizes. */
const PAD = 0.45
const RING = 0.36

/** The still scenery, painted small: one pixel of it is `pixel(layout)` of the screen's. */
export function paintBackdrop(
  layout: WorldLayout,
  width: number,
  height: number,
): HTMLCanvasElement | null {
  const u = pixel(layout)
  const art = document.createElement('canvas')
  art.width = Math.ceil(width / u)
  art.height = Math.ceil(height / u)
  const small = art.getContext('2d')
  if (!small) return null
  const b = brush(small)
  paintGarden(b, layout, art.width, art.height)
  paintEntrance(b, layout, art.width, art.height)
  grade(small, art.width, art.height)
  return art
}

export function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  layout: WorldLayout,
  width: number,
  height: number,
): void {
  const art = paintBackdrop(layout, width, height)
  if (!art) return
  const u = pixel(layout)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(art, 0, 0, art.width * u, art.height * u)
}

/** A wash of sun: warm where it comes from, cooler in the far corner, a little softer at the edges. */
function grade(ctx: CanvasRenderingContext2D, width: number, height: number): void {
  const sun = ctx.createLinearGradient(0, 0, width, height)
  sun.addColorStop(0, 'rgba(255, 214, 120, 0.4)')
  sun.addColorStop(0.55, 'rgba(255, 226, 170, 0.06)')
  sun.addColorStop(1, 'rgba(52, 92, 150, 0.28)')
  ctx.globalCompositeOperation = 'soft-light'
  ctx.fillStyle = sun
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'source-over'
  const x = width / 2
  const y = height / 2
  const edge = ctx.createRadialGradient(x, y, height * 0.48, x, y, Math.hypot(x, y))
  edge.addColorStop(0, 'rgba(24, 58, 66, 0)')
  edge.addColorStop(1, 'rgba(24, 58, 66, 0.16)')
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
  ctx.fillRect(x - scale * 8, y - scale, scale * 16, scale * 2)
  ctx.fillRect(x - scale * 6, y + scale, scale * 12, scale)
}

export interface FrameLabels {
  /** On the sign under the arch. */
  welcome: string
  hi: string
  /** The words of a moment's headline. */
  say: Say
}

/** Where the day's moments happen on this screen, and its evening, each worked out once. */
const stages = new WeakMap<WorldLayout, Marks>()
const waters = new WeakMap<WorldLayout, Area[]>()
const nights = new WeakMap<WorldLayout, HTMLCanvasElement | null>()

export function marksOf(layout: WorldLayout): Marks {
  let found = stages.get(layout)
  if (!found) stages.set(layout, (found = marks(layout)))
  return found
}

function pondsOf(layout: WorldLayout, { width, height }: { width: number; height: number }) {
  let found = waters.get(layout)
  if (!found) {
    const u = pixel(layout)
    waters.set(layout, (found = ponds(layout, Math.ceil(width / u), Math.ceil(height / u))))
  }
  return found
}

/** Every lamp of the evening, in art pixels. */
function lamps(layout: WorldLayout, stage: Marks): Lamp[] {
  const u = pixel(layout)
  const lamp = (x: number, y: number, radius: number, strength = 1) => ({ x, y, radius, strength })
  const arch = toArt(archBox(layout), u)
  const floor = toArt(layout.floor, u)
  const aisle = floor.height * 0.9
  // broad and soft over both lawns, so that everyone on them can still be made out
  const lawns = [0.14, 0.34, 0.66, 0.86].flatMap((across) =>
    [0.14, 0.4, 0.66].map((down) => ({
      ...lamp(
        floor.x + floor.width * across,
        floor.y + floor.height * down,
        floor.width * 0.13,
        0.62,
      ),
      warmth: 0.3,
    })),
  )
  return [
    ...lawns,
    ...pavilionLights(toArt(pavilionBox(layout), u)).map(({ x, y }) => lamp(x, y, 11)),
    ...archLights(layout).map(({ x, y }) => lamp(x, y, 11)),
    ...lanterns(layout).map(({ x, y }) => lamp(x / u, y / u - 6, 22)),
    ...layout.cells.map(({ cx, cy, width: cell }) =>
      lamp(cx / u, cy / u - 4, Math.min(34, Math.max(14, (cell * 0.26) / u))),
    ),
    // the couple's own light, clear and bright, and all the way up the carpet to it; then the
    // reception and the signs
    { ...lamp(stage.home.x, stage.home.y - 26, 76, 1.33), warmth: 0.25 },
    {
      ...lamp(stage.home.x, floor.y + floor.height / 2, aisle, 1.33),
      spread: (CARPET + 14) / aisle,
      warmth: 0.2,
    },
    lamp(stage.cake.x, stage.cake.y - 24, 26),
    lamp(stage.tower.x, stage.tower.y - 24, 26),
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
    lamps(layout, stage),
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
    p(C.shadow, x - 13, y - 1, 26, 2)
    p(C.shadow, x - 10, y + 1, 20, 1)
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

/** Where a guest's head is, from the top of their hair down to their chin, and their name's foot. */
export interface Anchor {
  x: number
  head: number
  chin: number
  foot: number
}

export interface WorldOptions {
  /** Called once, before the guests are gone through. */
  begin?: () => void
  /** Called for each guest, in the room's order, with where their head is. */
  person?: (actor: WallActor, anchor: Anchor, cheer: Cheer) => void
  /** Guests this says no to are not in the room at all. */
  present?: (actor: WallActor) => boolean
  /** The part of the screen being looked at: tables and guests outside it are not drawn. */
  only?: Box
  /** This one's place is still told while they walk out, so that they can be followed. */
  keep?: number
}

/** How far a guest or a table may reach outside its own place, to the side and up. */
const SPILL = 80

/**
 * The room and everyone in it, without anything written over it: what the big screen and a phone's
 * view of it share.
 */
export function drawWorld(
  ctx: CanvasRenderingContext2D,
  model: WallModel,
  layout: WorldLayout,
  size: { width: number; height: number },
  timeMs: number,
  labels: Pick<FrameLabels, 'welcome' | 'say'>,
  { begin, person, present, only, keep }: WorldOptions = {},
) {
  const { cells } = layout
  const { director } = model
  const scale = crowdScale(layout, model.actors.size)
  const u = pixel(layout)
  const still = prefersStill()
  const stageMarks = marksOf(layout)
  const couple = coupleNow(director, stageMarks, still)
  const show: Show = {
    ctx,
    u,
    size,
    director,
    marks: stageMarks,
    couple,
    ground: layout.floor.y / u,
    coupleFoot: stageMarks.home.y * u,
    still,
    timeMs,
  }
  const looked = (x: number, y: number, reach: number) =>
    !only ||
    (x + reach > only.x &&
      x - reach < only.x + only.width &&
      y + SPILL > only.y &&
      y - reach < only.y + only.height)

  drawPonds(ctx, pondsOf(layout, size), u, still ? 0 : timeMs)

  // the sign under the arch greets whoever has just come in by name
  const door = layout.entrance
  const arch = archBox(layout)
  const arrival = model.welcomed?.guest.nickname
  sign(
    ctx,
    arrival ? [labels.welcome, arrival] : [labels.welcome],
    arch.x + arch.width / 2,
    door.y + door.height * 0.72,
    Math.round(Math.max(14, Math.min(door.height * 0.19, arch.width * 0.1))),
    arch.width * 0.56,
  )

  const items: { y: number; draw: () => void }[] = cells.flatMap((cell, table) =>
    looked(cell.cx, cell.cy, cell.width / 2 + SPILL)
      ? [{ y: cell.cy, draw: () => drawTable(ctx, cell, table, u) }]
      : [],
  )
  const lantern = lanternArt()
  if (lantern) {
    const { image } = lantern
    for (const { x, y } of lanterns(layout)) {
      const left = (Math.round(x / u) - lantern.x) * u
      const top = (Math.round(y / u) - lantern.y) * u
      const draw = () => ctx.drawImage(image, left, top, image.width * u, image.height * u)
      items.push({ y, draw })
    }
  }
  items.push({ y: cakeAt(director, stageMarks, still).y * u, draw: () => drawCake(show) })
  if (director.stage === 'here') {
    items.push({
      y: couple.bride.y * u,
      draw: () => {
        const alpha = coupleAlpha(director, still)
        if (alpha < 1) ctx.globalAlpha = alpha
        drawCouple(ctx, couple, u, timeMs, still || director.moment === 'photo')
        drawProps(show)
        if (alpha < 1) ctx.globalAlpha = 1
      },
    })
  }
  const anchors = new Map<number, Anchor>()
  const sparklers: { id: number; x: number; foot: number }[] = []
  const tall = PERSON.tall * scale
  const nameSize = nameSizeOf(size)
  // while the room empties, each is drawn on their way out rather than where they stood
  const way = director.moment === 'farewell' ? wayOut(layout) : null
  begin?.()
  for (const actor of model.actors.values()) {
    const { id } = actor.guest
    if (!model.present(id) || (present && !present(actor))) continue
    let shown = actor
    let alpha = 1
    /** Gone from their place: nothing is written for them any more. */
    let left = false
    if (way) {
      const place = model.target(actor)
      const leaving = departure(id, place, director.elapsed, way, still)
      if (leaving === 'gone') continue
      const { at, walking, waving, done } = leaving
      alpha = leaving.alpha
      left = walking || alpha < 1
      // from wherever they had got to, onto the way out
      const position = {
        x: at.x + (actor.position.x - place.x) * (1 - done),
        y: at.y + (actor.position.y - place.y) * (1 - done),
      }
      // a wave of their own, or one asked for from their phone
      const hiRemaining = waving || actor.hiRemaining ? 1 : 0
      shown = { ...actor, position, moving: walking, hiRemaining, hopRemaining: 0 }
    }
    const { x, y } = feet(shown, layout)
    const cheer = cheerOf(director, id, still)
    // a jump and a cheer do not add up: whichever is higher
    const lift = Math.max(cheer.lift, still ? 0 : hopLift(shown))
    if (!left || id === keep) {
      // from where they stand, not the top of a hop, so their note does not hop with them
      const foot = y + 1 + nameSize * 1.1
      const anchor = { x, head: y - tall, chin: y - tall + 17 * scale, foot }
      anchors.set(id, anchor)
      person?.(actor, anchor, cheer)
    }
    if (!looked(x, y, SPILL)) continue
    if (cheer.raise === 'sparkler') sparklers.push({ id, x, foot: y - lift * scale })
    items.push({
      y,
      draw: () => {
        // idle: a slow bob out of step with the neighbours
        const idle = !shown.moving && !shown.hopRemaining
        const bob = idle && Math.floor(timeMs / 600 + id) % 2 ? scale / 2 : 0
        const foot = y - bob - lift * scale
        // those walking out are not in step with one another
        const pose = stance(shown, cheer, still ? 0 : timeMs + (left ? id * 211 : 0))
        if (alpha < 1) ctx.globalAlpha = alpha
        groundShadow(ctx, x, y, scale)
        drawAvatar(ctx, actor.guest.avatar, x, foot, scale, pose)
        if (cheer.raise || cheer.heart) {
          drawCheer(pen(ctx, scale), cheer, x / scale, foot / scale, timeMs, id)
        }
        if (alpha < 1) ctx.globalAlpha = 1
      },
    })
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
  for (const { id, x, foot } of sparklers) {
    drawSpark(ctx, scale, x / scale, foot / scale, still ? 0 : timeMs, id)
  }
  drawAmbient(ctx, layout, size, timeMs, director.dusk)
  const caught = director.catcher === null ? undefined : anchors.get(director.catcher)
  drawEffects(show, caught ? { x: caught.x / u, y: caught.head / u - 4 } : null)

  return { show, scale, anchors }
}

const nameSizeOf = ({ width, height }: { width: number; height: number }) =>
  Math.max(10, Math.min(40, height * 0.019, width * 0.017))

export function drawFrame(
  ctx: CanvasRenderingContext2D,
  model: WallModel,
  layout: WorldLayout,
  size: { width: number; height: number },
  timeMs: number,
  labels: FrameLabels,
  /**
   * No note rises above the couple's feet (one with no room over its speaker goes under their name)
   * or lies over another, and none settles where the gold arrow will be.
   */
  { notesBelowCouple = false } = {},
): void {
  const { cells } = layout
  const { director } = model
  const u = pixel(layout)
  const still = prefersStill()
  const stageMarks = marksOf(layout)
  const ribbonAt = namesRibbon(layout)
  const crowd = crowdScale(layout, model.actors.size)
  // nicknames go on top of everything, so no table cuts one in half
  const names: (NameTag & { speaker: boolean })[] = []
  const bodies: Box[] = []
  const nameSize = nameSizeOf(size)
  // what speech bubbles keep clear of where there is room: tables, flowers and guests
  const obstacles: Obstacle[] = cells.map((cell) => {
    const { rx, ry } = tableRadius(cell)
    const top = Math.min(cell.cy - ry, centrepiece(cell).y)
    return { x: cell.cx - rx, y: top, width: rx * 2, height: cell.cy + ry - top, weight: 3 }
  })
  // the couple are what the room is watching: notes, and the tails of notes, keep off wherever the
  // moment will take them, off the cake or the champagne they are at, and off the ribbon on top
  const sights = director.stage === 'here' ? [coupleArea(director.moment, stageMarks, still)] : []
  const { moment } = director
  if (moment === 'toast' || moment === 'cake') {
    const { x, y } = moment === 'toast' ? stageMarks.tower : cakeStop(stageMarks)
    sights.push({ x: x - 18, y: y - 50, width: 36, height: 50 })
  }
  for (const { x, y, width, height } of sights) {
    const box = { x: x * u, y: y * u, width: width * u, height: height * u }
    obstacles.push({ ...box, weight: 60, firm: true })
  }
  // as wide and as low as the ribbon can get, whatever it says
  const top = { x: size.width * 0.15, y: layout.stage.y, width: size.width * 0.7 }
  obstacles.push({ ...top, height: ribbonAt.size * 1.85, weight: 60, firm: true })
  const [half, tall] = [PERSON.half * crowd, PERSON.tall * crowd]
  const speaking = new Set(model.bubbles.visible.map((b) => b.guestId))
  const measure = (s: string) => ctx.measureText(s).width

  const person = (actor: WallActor, anchor: Anchor) => {
    const { id } = actor.guest
    const { x, y } = feet(actor, layout)
    obstacles.push({
      x: x - half,
      y: y - tall,
      width: half * 2,
      height: tall + nameSize,
      weight: 1,
    })
    // an extra has no name to write, and never speaks or is pointed at
    if (isExtra(actor.guest)) return
    const text = truncate(actor.guest.nickname, nameSize * 10, measure)
    const keep = actor.nameRemaining > 0 || speaking.has(id)
    // the tab and a gap, so neighbours' names never run together
    const width = measure(text) + TAB * 2 + 2
    // someone at the edge of the floor keeps their whole name on the screen
    const nameX = Math.max(width / 2 + 2, Math.min(size.width - width / 2 - 2, x))
    const speaker = speaking.has(id)
    names.push({ text, x: nameX, y: y + 1, width, keep, speaker })
    if (speaker) {
      // whoever is speaking is there to be seen
      obstacles.push({ x: nameX - width / 2, y, width, height: nameSize * 1.4, weight: 8 })
      obstacles.push({ ...faceOf(anchor, crowd), weight: 20 })
    }
    bodies.push({ x: x - half * 0.75, y: y - tall, width: half * 1.5, height: tall })
    // on the demo's screen the gold arrow is how you find yourself: no note settles where it will be
    if (notesBelowCouple && actor.pointRemaining && !speaker) {
      const to = feet({ position: model.target(actor) }, layout)
      const size = Math.max(2, crowd)
      // the arrow's picture and its bob, over their head
      const up = 16 * size
      const box = { x: to.x - 6 * size, y: to.y - tall - up, width: 12 * size, height: up + tall }
      obstacles.push({ ...box, weight: 20 })
    }
  }

  const { show, scale, anchors } = drawWorld(ctx, model, layout, size, timeMs, labels, {
    begin: () => (ctx.font = `700 ${nameSize}px ${FONT}`),
    person,
  })
  const { couple } = show

  // the notes are placed before the names are drawn: they are see-through, so a name left under one
  // would show among its words
  const quiet = model.state.isPaused || director.holdsNotes
  // one art pixel under the couple's feet: their art ends just below where they stand
  const ceiling = notesBelowCouple ? (stageMarks.home.y + 1) * u : -Infinity
  const cards = quiet
    ? []
    : placeCards(ctx, model.bubbles.visible, anchors, size, obstacles, scale, ceiling)
  const beside = (name: NameTag, box: Box) =>
    Math.abs(name.x - box.x - box.width / 2) >= (name.width + box.width) / 2 ||
    name.y >= box.y + box.height ||
    name.y + nameSize <= box.y
  // and no name lies across the couple as they go by
  const { bride, groom } = couple
  const pair = {
    x: (bride.x - COUPLE_WIDTH / 2) * u,
    y: (bride.y - COUPLE_HEIGHT) * u,
    width: (groom.x - bride.x + COUPLE_WIDTH) * u,
    height: COUPLE_HEIGHT * u,
  }
  const clear = names.filter(
    (name) => beside(name, pair) && (name.speaker || cards.every(({ box }) => beside(name, box))),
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

  drawHellos(ctx, model, anchors, speaking, labels.hi, nameSize)
  drawArrows(ctx, model, anchors, speaking, scale, still ? 0 : timeMs)
  drawCards(ctx, cards)
  const catcher = director.catcher === null ? undefined : model.actors.get(director.catcher)
  drawHeadline(
    show,
    { say: labels.say, title: model.state.title, catcherName: catcher?.guest.nickname ?? null },
    ribbonAt,
  )
}

/** Up and down again over the length of a jump. */
function hopLift({ hopRemaining }: WallActor): number {
  return Math.round(Math.sin((hopRemaining / HOP_MS) * Math.PI) * HOP_HEIGHT)
}

/** How a guest stands this frame: walking, cheering, waving hello, or blinking now and then. */
function stance(actor: WallActor, cheer: Cheer, timeMs: number): Stance {
  const { id } = actor.guest
  const holds = cheer.raise === 'glass' || cheer.raise === 'sparkler'
  const wave = Math.floor(timeMs / 220) % 2 ? 'wave2' : 'wave1'
  return {
    step: actor.moving ? ([1, 0, 2, 0] as const)[Math.floor(timeMs / 130) % 4] : 0,
    arms:
      cheer.arms || (actor.hopRemaining && !holds)
        ? 'cheer'
        : holds
          ? 'wave1'
          : actor.hiRemaining
            ? wave
            : undefined,
    blink: timeMs > 0 && (timeMs + id * 977) % (3700 + (id % 7) * 300) < 130,
  }
}

export function feet({ position }: Pick<WallActor, 'position'>, { floor }: WorldLayout) {
  return { x: floor.x + position.x * floor.width, y: floor.y + position.y * floor.height }
}

export function drawHellos(
  ctx: CanvasRenderingContext2D,
  model: WallModel,
  anchors: Map<number, Anchor>,
  speaking: Set<number>,
  text: string,
  nameSize: number,
): void {
  const font = Math.round(nameSize * 1.15)
  ctx.font = `800 ${font}px ${FONT}`
  const width = ctx.measureText(text).width + font
  const height = Math.round(font * 1.5)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  for (const [id, actor] of model.actors) {
    const anchor = anchors.get(id)
    // their note is up there already; they still wave
    if (!actor.hiRemaining || !anchor || speaking.has(id)) continue
    const y = anchor.head - height - 2
    ctx.fillStyle = C.light
    roundBox(ctx, { x: anchor.x - width / 2, y, width, height }, height / 2)
    ctx.fillStyle = C.ink
    ctx.fillText(text, anchor.x, y + height / 2 + 1)
  }
}

/** Its tip is at the foot of the picture. */
const arrowArt = stamp(ICON_SIZE, ICON_SIZE, 6, 11, (b) => {
  for (const p of iconPixels('arrow')) b.rect(p.color, p.x, p.y, p.w, p.h)
})

/** "This one is you": over whoever has just moved or walked in, so that they can find themselves. */
function drawArrows(
  ctx: CanvasRenderingContext2D,
  model: WallModel,
  anchors: Map<number, Anchor>,
  speaking: Set<number>,
  scale: number,
  timeMs: number,
): void {
  if (!arrowArt()) return
  // as coarse as the people it points at, but never too small to spot in a full room
  const size = Math.max(2, scale)
  ctx.imageSmoothingEnabled = false
  for (const [id, { pointRemaining, hiRemaining }] of model.actors) {
    const anchor = anchors.get(id)
    if (!pointRemaining || hiRemaining || speaking.has(id) || !anchor) continue
    drawArrow(ctx, anchor, size, timeMs)
  }
}

/** The gold arrow, bobbing, its tip just above a head; `size` is one of its pixels. */
export function drawArrow(
  ctx: CanvasRenderingContext2D,
  { x, head }: Pick<Anchor, 'x' | 'head'>,
  size: number,
  timeMs: number,
): void {
  const arrow = arrowArt()
  if (!arrow) return
  const { image } = arrow
  const bob = Math.round(Math.abs(Math.sin(timeMs / 260)) * 3)
  const left = Math.round(x) - arrow.x * size
  const top = Math.round(head) - (arrow.y + 2 + bob) * size
  ctx.drawImage(image, left, top, image.width * size, image.height * size)
}

/**
 * The card and its tail as one outline, so the see-through fill is laid once and shows no seam. The
 * tail leaves from whichever side faces the speaker.
 */
function traceBubble(
  ctx: CanvasRenderingContext2D,
  box: Box,
  { x, head, chin }: Anchor,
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
    // from below, up to their chin and not across their face
    ctx.lineTo(alongX - 5, box.y)
    ctx.lineTo(x, Math.min(chin, box.y))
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

const faceOf = ({ x, head, chin }: Anchor, scale: number): Box => ({
  x: x - PERSON.half * scale,
  y: head,
  width: PERSON.half * 2 * scale,
  height: chin - head,
})

export interface Card {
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
export function placeCards(
  ctx: CanvasRenderingContext2D,
  bubbles: Bubble[],
  anchors: Map<number, Anchor>,
  size: { width: number; height: number },
  obstacles: Obstacle[],
  scale: number,
  /** The highest a note may reach. */
  ceiling: number,
  font = noteSize(size),
  /** A longer note is cut off with "…". */
  maxLines = Infinity,
): Card[] {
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
  const notes = bubbles.flatMap((bubble) => {
    const anchor = anchors.get(bubble.guestId)
    if (!anchor) return []
    // narrow where the words allow; long notes, Chinese ones above all, get a wider card instead
    let lines: string[] = []
    for (const ems of [15, 20, 26]) {
      lines = wrapText(bubble.text, Math.min(font * ems, size.width * 0.6), measure)
      if (lines.length <= 3) break
    }
    if (lines.length > maxLines) {
      lines = lines.slice(0, maxLines)
      lines[maxLines - 1] += '…'
    }
    const width = Math.max(...lines.map(measure)) + corner + pad * 2
    const height = pad * 2 + line * lines.length
    return [{ bubble, anchor, lines, width, height }]
  })
  // with a ceiling there is less room and no note may lie on another, so the biggest choose first
  const fenced = Number.isFinite(ceiling)
  if (fenced) notes.sort((a, b) => b.height - a.height)
  const top = Math.max(8, ceiling)

  for (const { bubble, anchor, lines, width, height } of notes) {
    const from = { x: anchor.x, y: anchor.head - tail }
    const before = held.get(bubble)
    // no room over their head: the note goes under their name instead
    const under = from.y - height < ceiling
    // covering your own speaker is the worst place of all
    const avoid = [...obstacles, { ...faceOf(anchor, scale), weight: 150 }]
    let box = under
      ? placeUnder({ x: anchor.x, y: anchor.foot + tail }, { width, height }, size)
      : placeBubble(from, { width, height }, size, taken, avoid, before, top)
    if (fenced) {
      // placeBubble has already tried where it was; a note under a name has not
      const kept = under && before ? { x: from.x + before.x, y: from.y + before.y } : undefined
      box = clearOfNotes(box, from, size, taken, avoid, top, kept)
    }
    held.set(bubble, { x: box.x - from.x, y: box.y - from.y })
    taken.push(box)
    // from below, a tail stops at their name rather than crossing it to reach their chin
    const chin = under ? anchor.foot : anchor.chin
    placed.push({ bubble, anchor: { ...anchor, chin }, box, lines, font })
  }
  return placed
}

export function drawCards(ctx: CanvasRenderingContext2D, cards: Card[]): void {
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
