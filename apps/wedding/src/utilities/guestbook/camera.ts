/**
 * Which part of the big screen a phone's close-up shows. It follows the guest, turns to the couple
 * while a moment plays, and never cuts the couple in half: they are wholly in the picture or wholly
 * out of it. No DOM in here.
 *
 * "World" is the wall's own pixels; a view's `zoom` is phone pixels to one of them.
 */
import type { Box } from './bubbles'
import { COUPLE_HEIGHT, COUPLE_WIDTH } from './couple'
import { APART, type Couple } from './moments'
import type { Point } from './world'

export interface Size {
  width: number
  height: number
}

/** The world point at the picture's top left, and the zoom. */
export interface View {
  x: number
  y: number
  zoom: number
}

/** About this many phone pixels to one pixel of a guest's sprite. */
const SPRITE_PIXEL = 2
/** Room left round the couple in the closest view. */
const AROUND = 1.15
/** Under their feet: their shadows. */
const SHADOW = 2

export function coupleBox({ bride, groom }: Couple, u: number): Box {
  const left = Math.min(bride.x, groom.x) - COUPLE_WIDTH / 2
  const right = Math.max(bride.x, groom.x) + COUPLE_WIDTH / 2
  const top = Math.min(bride.y, groom.y) - COUPLE_HEIGHT
  const foot = Math.max(bride.y, groom.y) + SHADOW
  return { x: left * u, y: top * u, width: (right - left) * u, height: (foot - top) * u }
}

/** As close as the phone goes: never so close that the couple, side by side, would not fit. */
export function closeZoom(view: Size, sprite: number, u: number): number {
  const width = (APART * 2 + COUPLE_WIDTH) * u * AROUND
  const height = (COUPLE_HEIGHT + SHADOW) * u * AROUND
  return Math.min(SPRITE_PIXEL / sprite, view.width / width, view.height / height)
}

/** The whole big screen, in the middle of the picture. */
export function wholeView(view: Size, world: Size): View {
  const zoom = Math.min(view.width / world.width, view.height / world.height)
  return {
    x: (world.width - view.width / zoom) / 2,
    y: (world.height - view.height / zoom) / 2,
    zoom,
  }
}

const clamp = (value: number, from: number, to: number) => Math.max(from, Math.min(to, value))
const middle = ({ x, y, width, height }: Box): Point => ({ x: x + width / 2, y: y + height / 2 })
/** Rounding must not count as a cut. */
const EPSILON = 1e-6

function union(a: Box, b: Box): Box {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  }
}

/** What of `box` is on the wall at all: they walk in from below its foot. */
export function onWall(box: Box, world: Size): Box | null {
  const x = Math.max(0, box.x)
  const y = Math.max(0, box.y)
  const width = Math.min(world.width, box.x + box.width) - x
  const height = Math.min(world.height, box.y + box.height) - y
  return width > 0 && height > 0 ? { x, y, width, height } : null
}

/** Keeps the picture on the wall; one wider or taller than the wall has it in the middle. */
function keepOnWall({ x, y }: Point, shown: Size, world: Size): Point {
  const axis = (at: number, span: number, all: number) =>
    span >= all ? all / 2 : clamp(at, span / 2, all - span / 2)
  return { x: axis(x, shown.width, world.width), y: axis(y, shown.height, world.height) }
}

/** `box` is wholly inside the picture about `centre`, or wholly outside it. */
export function wholeOrNone(centre: Point, shown: Size, box: Box): boolean {
  const left = centre.x - shown.width / 2
  const top = centre.y - shown.height / 2
  const right = left + shown.width
  const bottom = top + shown.height
  const inside =
    box.x >= left - EPSILON &&
    box.y >= top - EPSILON &&
    box.x + box.width <= right + EPSILON &&
    box.y + box.height <= bottom + EPSILON
  const outside =
    box.x >= right - EPSILON ||
    box.y >= bottom - EPSILON ||
    box.x + box.width <= left + EPSILON ||
    box.y + box.height <= top + EPSILON
  return inside || outside
}

/**
 * The nearest centre to `centre` that does not cut the couple, preferring one that still has the
 * guest (`own`) in the picture.
 */
function spareCouple(centre: Point, shown: Size, couple: Box, world: Size, own: Box | null): Point {
  if (wholeOrNone(centre, shown, couple)) return centre
  const [w, h] = [shown.width / 2, shown.height / 2]
  const right = couple.x + couple.width
  const bottom = couple.y + couple.height
  const taking = {
    x: clamp(centre.x, right - w, couple.x + w),
    y: clamp(centre.y, bottom - h, couple.y + h),
  }
  const choices = [
    taking,
    { x: Math.min(centre.x, couple.x - w), y: centre.y },
    { x: Math.max(centre.x, right + w), y: centre.y },
    { x: centre.x, y: Math.min(centre.y, couple.y - h) },
    { x: centre.x, y: Math.max(centre.y, bottom + h) },
  ]
    .map((choice) => keepOnWall(choice, shown, world))
    .filter((choice) => wholeOrNone(choice, shown, couple))
  const loses = (at: Point) => {
    if (!own) return 0
    const { x, y } = middle(own)
    return Math.abs(x - at.x) > w || Math.abs(y - at.y) > h ? 1 : 0
  }
  const far = (at: Point) => Math.hypot(at.x - centre.x, at.y - centre.y)
  choices.sort((a, b) => loses(a) - loses(b) || far(a) - far(b))
  return choices[0] ?? keepOnWall(taking, shown, world)
}

export interface Shot {
  /** The phone's picture, in its own pixels. */
  view: Size
  world: Size
  zoom: number
  couple: Box
  /** The moment playing: the camera turns to the couple for as long. */
  moment: string | null
  /** What else the moment is about (the cake, the champagne), shown with them if it fits. */
  also?: Box
  /** The guest whose phone this is, if the wall has said where they are. */
  own: Box | null
  /** Less motion: the camera only jumps, once they are about to leave the picture. */
  still: boolean
}

export function createCamera() {
  let centre: Point | null = null
  let turned = false

  return {
    look({ view, world, zoom, couple, moment, also, own, still }: Shot): View {
      const shown = { width: view.width / zoom, height: view.height / zoom }
      const seen = onWall(couple, world)
      const cut = !centre || turned !== !!moment
      turned = !!moment
      let next = centre ?? middle(couple)

      if (moment) {
        const both = also && union(couple, also)
        const fits = both && both.width <= shown.width && both.height <= shown.height
        next = middle(fits ? both : couple)
      } else if (own) {
        const at = middle(own)
        if (cut) next = at
        else if (still) {
          const gone =
            Math.abs(at.x - next.x) > (shown.width - own.width) / 2 ||
            Math.abs(at.y - next.y) > (shown.height - own.height) / 2
          if (gone) next = at
        } else {
          // only once they leave the middle third
          next = {
            x: clamp(next.x, at.x - shown.width / 6, at.x + shown.width / 6),
            y: clamp(next.y, at.y - shown.height / 6, at.y + shown.height / 6),
          }
        }
      }

      next = keepOnWall(next, shown, world)
      if (seen) next = spareCouple(next, shown, seen, world, moment ? null : own)
      centre = next
      return { x: next.x - shown.width / 2, y: next.y - shown.height / 2, zoom }
    },
    /** The next look starts afresh. */
    reset() {
      centre = null
    },
  }
}
