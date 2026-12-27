/**
 * The phone's picture of the big screen: the wall's own scenery and people, zoomed, with names and
 * notes written in the phone's own pixels so that they can be read. Nothing written here ever lies
 * over the couple.
 */
import {
  placeNames,
  tailEdge,
  uncrowdedNames,
  type Box,
  type NameTag,
  type Obstacle,
} from './bubbles'
import { coupleBox, type Size, type View } from './camera'
import { truncate } from './text'
import {
  drawArrow,
  drawCards,
  drawHellos,
  drawWorld,
  feet,
  FONT,
  placeCards,
  type Anchor,
  type Card,
  type FrameLabels,
} from './render'
import { PERSON } from './sprite'
import type { WallModel } from './wallModel'
import { crosses, pixel, type WorldLayout } from './world'
import { roundBox } from './lettering'

const BEHIND = '#161426'
const C = { pill: 'rgba(22, 38, 36, 0.82)', own: '#c4361f', name: '#f6f1e4' }
const NAME_SIZE = 12
const OWN_NAME_SIZE = 14
const NOTE_SIZE = 16
/** Lower than this, one note is all the picture can spare, and three lines of it. */
const SHORT_PICTURE = 160
/** Phone pixels to one pixel of the arrow. */
const ARROW = 2
/** The arrow's picture and its bob, in its own pixels. */
const ARROW_BOX = { half: 6, tall: 16 }

const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

export interface PhoneScene {
  model: WallModel
  layout: WorldLayout
  /** The wall's size, in its own pixels. */
  world: Size
  view: View
  /** The picture's size, in the phone's pixels. */
  size: Size
  ownId: number
  /** The whole screen is shown: only the guest's own name is written. */
  whole: boolean
}

export interface Writing {
  /** Name tabs, `x` their middle. The guest's own is last, so on top. */
  names: (NameTag & { own: boolean })[]
  /** Heads of those who wave. */
  hellos: Map<number, Anchor>
  /** Over the guest's head, or under their name when the couple are just above. */
  arrow: { x: number; head: number; below: boolean; box: Box } | null
  cards: Card[]
}

export const tabOf = ({ x, y, width, own }: NameTag & { own: boolean }): Box => ({
  x: x - width / 2,
  y: y - 1,
  width,
  height: (own ? OWN_NAME_SIZE : NAME_SIZE) * 1.25,
})

/**
 * What to write over the picture and where, keeping all of it off the couple (`couple`, in the
 * picture's pixels). `ctx` only measures.
 */
export function writingFor(
  ctx: CanvasRenderingContext2D,
  { model, layout, view, size, ownId, whole }: PhoneScene,
  anchors: ReadonlyMap<number, Anchor>,
  scale: number,
  couple: Box,
): Writing {
  const sprite = scale * view.zoom
  const across = (x: number) => (x - view.x) * view.zoom
  const down = (y: number) => (y - view.y) * view.zoom
  /** Those in the picture, with their heads and feet in its pixels. */
  const here = new Map<number, Anchor>()
  const bodies: Box[] = []
  const tags: (NameTag & { own: boolean })[] = []
  let own: (NameTag & { own: boolean }) | null = null

  for (const [id, actor] of model.actors) {
    const anchor = anchors.get(id)
    if (!anchor) continue
    const x = across(anchor.x)
    const y = down(feet(actor, layout).y)
    const head = down(anchor.head)
    if (x < 0 || x > size.width || y < 0 || head > size.height) continue
    // under their name, where a note with no room above goes
    const foot = y + 2 + OWN_NAME_SIZE * 1.25
    here.set(id, { x, head, chin: down(anchor.chin), foot })
    const body = { x: x - PERSON.half * sprite, y: head, width: PERSON.half * 2 * sprite }
    bodies.push({ ...body, height: PERSON.tall * sprite })
    const mine = id === ownId
    if (whole && !mine) continue
    ctx.font = `700 ${mine ? OWN_NAME_SIZE : NAME_SIZE}px ${FONT}`
    const measure = (s: string) => ctx.measureText(s).width
    const text = truncate(actor.guest.nickname, size.width * 0.45, measure)
    const width = measure(text) + 10
    const tag = {
      text,
      x: Math.max(width / 2 + 2, Math.min(size.width - width / 2 - 2, x)),
      y: Math.min(size.height - OWN_NAME_SIZE * 1.3, y + 2),
      width,
      keep: mine,
      own: mine,
    }
    if (mine) own = tag
    else if (!overlaps(tabOf(tag), couple)) tags.push(tag)
  }

  // the couple are never written on: the guest's own name steps aside
  if (own && overlaps(tabOf(own), couple)) {
    const left = couple.x - own.width / 2 - 1
    const right = couple.x + couple.width + own.width / 2 + 1
    const nearer = Math.abs(own.x - left) < Math.abs(own.x - right)
    const fits = (x: number) => x - own!.width / 2 >= 0 && x + own!.width / 2 <= size.width
    own.x = fits(nearer ? left : right) ? (nearer ? left : right) : nearer ? right : left
  }

  let arrow: Writing['arrow'] = null
  const mine = here.get(ownId)
  if (mine) {
    const box = {
      x: mine.x - ARROW_BOX.half * ARROW,
      y: mine.head - ARROW_BOX.tall * ARROW,
      width: ARROW_BOX.half * 2 * ARROW,
      height: ARROW_BOX.tall * ARROW,
    }
    const below = overlaps(box, couple)
    if (below && own) box.y = tabOf(own).y + tabOf(own).height
    arrow = { x: mine.x, head: mine.head, below, box }
    if (overlaps(box, couple)) arrow = null
  }

  const speaking = new Set(model.bubbles.visible.map((b) => b.guestId))
  const hellos = new Map<number, Anchor>()
  const hello = { width: NAME_SIZE * 4, height: NAME_SIZE * 2 }
  for (const [id, anchor] of here) {
    const box = { ...hello, x: anchor.x - hello.width / 2, y: anchor.head - hello.height - 2 }
    if (!speaking.has(id) && !overlaps(box, couple)) hellos.set(id, anchor)
  }

  const cards = placeNotes(ctx, model, here, { size, ownId, sprite, couple, own, arrow })
  // as on the wall, their own note points to them in the arrow's place
  const said = cards.find((card) => card.bubble.guestId === ownId)
  if (said) {
    arrow = null
    if (own) clearOfCard(own, said.box, size, couple)
  }

  const free = (tag: NameTag & { own: boolean }) =>
    cards.every((card) => !overlaps(tabOf(tag), card.box))
  const room = placeNames(
    uncrowdedNames(own ? [...tags.filter(free), own] : tags.filter(free), bodies, NAME_SIZE),
    NAME_SIZE * 1.3,
  ).filter((tag) => !tag.own && !overlaps(tabOf(tag), couple))
  return { names: own ? [...room, own] : room, hellos, arrow, cards }
}

/** With no room for both, the guest's name moves under what they said, or over it. */
function clearOfCard(own: NameTag & { own: boolean }, card: Box, size: Size, couple: Box): void {
  if (!overlaps(tabOf(own), card)) return
  const { height } = tabOf(own)
  for (const y of [card.y + card.height + 2, card.y - height]) {
    const tab = tabOf({ ...own, y })
    if (tab.y < 0 || tab.y + height > size.height || overlaps(tab, couple)) continue
    own.y = y
    return
  }
}

/** At most two notes, the guest's own first, each whole and clear of the couple and each other. */
function placeNotes(
  ctx: CanvasRenderingContext2D,
  model: WallModel,
  here: ReadonlyMap<number, Anchor>,
  {
    size,
    ownId,
    sprite,
    couple,
    own,
    arrow,
  }: {
    size: Size
    ownId: number
    sprite: number
    couple: Box
    own: (NameTag & { own: boolean }) | null
    arrow: Writing['arrow']
  },
): Card[] {
  // as on the wall: none while paused, or while the moment has them wait
  if (model.state.isPaused || model.director.holdsNotes) return []
  const short = size.height < SHORT_PICTURE
  const chosen = model.bubbles.visible
    .filter((bubble) => here.has(bubble.guestId))
    .sort((a, b) => Number(b.guestId === ownId) - Number(a.guestId === ownId))
    .slice(0, short ? 1 : 2)

  const obstacles: Obstacle[] = [{ ...couple, weight: 60, firm: true }]
  if (own) obstacles.push({ ...tabOf(own), weight: 40 })
  if (arrow) obstacles.push({ ...arrow.box, weight: 40 })
  const placed = placeCards(
    ctx,
    chosen,
    new Map(here),
    size,
    obstacles,
    sprite,
    -Infinity,
    NOTE_SIZE,
    short ? 3 : 5,
  )
  const kept: Card[] = []
  for (const card of placed) {
    const { box, anchor } = card
    // nor may a tail run across them
    const tip = { x: anchor.x, y: anchor.head }
    const from = {
      x: Math.max(box.x, Math.min(box.x + box.width, tip.x)),
      y: Math.max(box.y, Math.min(box.y + box.height, tip.y)),
    }
    const tail = tailEdge(box, tip.x, tip.y) !== null && crosses(from, tip, couple)
    if (tail || overlaps(box, couple)) continue
    // another's note never takes the place of the guest's own name
    if (own && card.bubble.guestId !== ownId && overlaps(box, tabOf(own))) continue
    if (kept.every((other) => !overlaps(other.box, box))) kept.push(card)
  }
  return kept
}

/** The part of the scenery in the picture, from the whole of it painted small. */
function drawScenery(
  ctx: CanvasRenderingContext2D,
  art: HTMLCanvasElement,
  u: number,
  shown: Box,
): void {
  const left = Math.max(0, Math.floor(shown.x / u))
  const top = Math.max(0, Math.floor(shown.y / u))
  const width = Math.min(art.width, Math.ceil((shown.x + shown.width) / u)) - left
  const height = Math.min(art.height, Math.ceil((shown.y + shown.height) / u)) - top
  if (width <= 0 || height <= 0) return
  ctx.drawImage(art, left, top, width, height, left * u, top * u, width * u, height * u)
}

export function drawPhone(
  ctx: CanvasRenderingContext2D,
  scene: PhoneScene,
  {
    backdrop,
    ratio,
    timeMs,
    labels,
    present,
  }: {
    backdrop: HTMLCanvasElement
    /** Canvas pixels to one of the phone's. */
    ratio: number
    timeMs: number
    labels: Pick<FrameLabels, 'welcome' | 'say' | 'hi'>
    present: (guestId: number) => boolean
  },
): void {
  const { model, layout, world, view, size } = scene
  const u = pixel(layout)
  const zoom = view.zoom * ratio
  const shown = {
    x: view.x,
    y: view.y,
    width: size.width / view.zoom,
    height: size.height / view.zoom,
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = BEHIND
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  ctx.save()
  // on whole canvas pixels, so that the art does not shimmer as the camera moves
  ctx.setTransform(zoom, 0, 0, zoom, Math.round(-view.x * zoom), Math.round(-view.y * zoom))
  // nothing of the room is drawn outside the screen it is on
  ctx.beginPath()
  ctx.rect(0, 0, world.width, world.height)
  ctx.clip()
  ctx.imageSmoothingEnabled = false
  drawScenery(ctx, backdrop, u, shown)
  const { show, scale, anchors } = drawWorld(ctx, model, layout, world, timeMs, labels, {
    present: (actor) => present(actor.guest.id),
    only: shown,
  })
  ctx.restore()

  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  const pair = coupleBox(show.couple, u)
  const couple = {
    x: (pair.x - view.x) * view.zoom,
    y: (pair.y - view.y) * view.zoom,
    width: pair.width * view.zoom,
    height: pair.height * view.zoom,
  }
  const { names, hellos, arrow, cards } = writingFor(ctx, scene, anchors, scale, couple)

  const write = (name: Writing['names'][number]) => {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'top'
    ctx.font = `700 ${name.own ? OWN_NAME_SIZE : NAME_SIZE}px ${FONT}`
    ctx.fillStyle = name.own ? C.own : C.pill
    roundBox(ctx, tabOf(name), 4)
    ctx.fillStyle = C.name
    ctx.fillText(name.text, name.x, name.y + 1)
  }
  names.filter((name) => !name.own).forEach(write)
  drawHellos(ctx, model, hellos, new Set(), labels.hi, NAME_SIZE)
  drawCards(ctx, cards)
  // their own name and arrow are on top of everything
  names.filter((name) => name.own).forEach(write)
  if (arrow) {
    ctx.imageSmoothingEnabled = false
    if (arrow.below) {
      // turned over, pointing up at them
      ctx.save()
      ctx.translate(0, arrow.box.y)
      ctx.scale(1, -1)
      drawArrow(ctx, { x: arrow.x, head: 0 }, ARROW, timeMs)
      ctx.restore()
    } else drawArrow(ctx, arrow, ARROW, timeMs)
  }
}
