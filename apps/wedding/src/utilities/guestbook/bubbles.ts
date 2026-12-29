/** Which speech bubbles are up: at most `MAX_BUBBLES`, the rest queue; idle messages take turns. */
import { BUBBLE_MS, GREET_COOLDOWN_MS } from '@/constants/Guestbook'
import type { GuestbookWallMessage } from '@/interfaces/Guestbook.model'
import { crosses, type Point } from './world'

export const MAX_BUBBLES = 3
/** Old messages brought back while nothing new is waiting. */
const IDLE_BUBBLES = 2
const IDLE_GAP_MS = 4000
/** A message that just left the screen is not brought straight back. */
const REPEAT_GAP_MS = 15_000
/** Greetings leave room for new messages, and one guest cannot keep pressing theirs up. */
const MAX_GREETINGS = 2

export interface Bubble {
  messageId: number
  guestId: number
  text: string
  greeting: boolean
  /** Time left on screen; frozen while paused. */
  remaining: number
}

export class BubbleQueue {
  visible: Bubble[] = []
  /** New messages: shown before anything else, each one in full. */
  private fresh: GuestbookWallMessage[] = []
  private greetings: GuestbookWallMessage[] = []
  /** Those up that are new, not brought back or asked for. */
  private firstShowing = new WeakSet<Bubble>()
  private greetedAt = new Map<number, number>()
  private endedAt = new Map<number, number>()
  private clock = 0
  private idleIndex = 0
  private idleWait = 0

  /** A message just posted. */
  push(message: GuestbookWallMessage): void {
    if (this.fresh.some((m) => m.id === message.id)) return
    this.fresh.push(message)
    this.greetings = this.greetings.filter((m) => m.guestId !== message.guestId)
  }

  /** A new message is still waiting, or still up for the first time. */
  get busy(): boolean {
    return this.fresh.length > 0 || this.visible.some((b) => this.firstShowing.has(b))
  }

  /** "Say my greeting". Ignored while that guest has something up or waiting, or just asked. */
  greet(message: GuestbookWallMessage): void {
    const { guestId } = message
    const busy = [...this.visible, ...this.fresh, ...this.greetings].some(
      (b) => b.guestId === guestId,
    )
    if (busy || this.clock - (this.greetedAt.get(guestId) ?? -Infinity) < GREET_COOLDOWN_MS) return
    this.greetedAt.set(guestId, this.clock)
    this.greetings.push(message)
  }

  removeMessage(messageId: number): void {
    this.keep((id) => id !== messageId)
  }

  removeGuest(guestId: number): void {
    this.keep((_, guest) => guest !== guestId)
  }

  /** Forget anything no longer in `messages` (after a reconnect snapshot). */
  retain(messages: GuestbookWallMessage[]): void {
    const ids = new Set(messages.map((m) => m.id))
    this.keep((id) => ids.has(id))
  }

  private keep(wanted: (messageId: number, guestId: number) => boolean): void {
    this.fresh = this.fresh.filter((m) => wanted(m.id, m.guestId))
    this.greetings = this.greetings.filter((m) => wanted(m.id, m.guestId))
    this.visible = this.visible.filter((b) => wanted(b.messageId, b.guestId))
  }

  /** Advances time. `idle` is every message that may be rotated back on screen. */
  tick(elapsedMs: number, idle: GuestbookWallMessage[]): void {
    this.clock += elapsedMs
    this.idleWait -= elapsedMs
    for (const bubble of this.visible) bubble.remaining -= elapsedMs
    for (const bubble of this.visible) {
      if (bubble.remaining > 0) continue
      this.endedAt.set(bubble.messageId, this.clock)
      this.idleWait = IDLE_GAP_MS
    }
    this.visible = this.visible.filter((b) => b.remaining > 0)

    this.fill(this.fresh, false, MAX_BUBBLES)
    this.fill(this.greetings, true, MAX_GREETINGS)

    if (this.fresh.length || this.greetings.length) return
    if (this.visible.length >= IDLE_BUBBLES || this.idleWait > 0) return
    for (let tried = 0; tried < idle.length; tried++) {
      const message = idle[this.idleIndex++ % idle.length]
      if (this.isUp(message.guestId)) continue
      if (this.clock - (this.endedAt.get(message.id) ?? -Infinity) < REPEAT_GAP_MS) continue
      this.show(message, false)
      this.idleWait = IDLE_GAP_MS
      return
    }
  }

  private isUp(guestId: number): boolean {
    return this.visible.some((b) => b.guestId === guestId)
  }

  /** One bubble per guest: their next one waits for this one to finish. */
  private fill(queue: GuestbookWallMessage[], greeting: boolean, limit: number): void {
    while (this.visible.length < MAX_BUBBLES) {
      if (this.visible.filter((b) => b.greeting === greeting).length >= limit) return
      const next = queue.findIndex((m) => !this.isUp(m.guestId))
      if (next < 0) return
      const bubble = this.show(queue.splice(next, 1)[0], greeting)
      if (!greeting) this.firstShowing.add(bubble)
    }
  }

  private show(message: GuestbookWallMessage, greeting: boolean): Bubble {
    const bubble = {
      messageId: message.id,
      guestId: message.guestId,
      text: message.publicText,
      greeting,
      remaining: BUBBLE_MS,
    }
    this.visible.push(bubble)
    return bubble
  }
}

/** Share of a bubble's time still to run, 1 (just up) to 0, for its countdown. */
export const bubbleProgress = (remaining: number): number =>
  Math.max(0, Math.min(1, remaining / BUBBLE_MS))

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

/**
 * Something a bubble should not cover; the higher the weight, the harder it is avoided. A `firm` one
 * also moves a bubble that is already up, and is not to have a tail across it either.
 */
export type Obstacle = Box & { weight: number; firm?: boolean }

/** Bubbles hiding each other is worse than anything they could hide in the room. */
const BUBBLE_WEIGHT = 100

/** A bubble already up does not move for an overlap this shallow: the hop would be worse. */
const SLIVER = 6

const clashes = (a: Box, b: Box) =>
  Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > SLIVER &&
  Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > SLIVER

/** Places to try, in bubble widths and heights from straight above the speaker. */
const SHIFTS_X = [0, -0.4, 0.4, -0.7, 0.7]
const SHIFTS_Y = [0, -0.5, -1, -1.5, -2, 0.5, 1, 2, 3, 4]

/** Where a bubble's tail sets out for its speaker, near enough to tell what it runs across. */
const tailFrom = (box: Box, speaker: Point): Point => ({
  x: Math.max(box.x, Math.min(box.x + box.width, speaker.x)),
  y: Math.max(box.y, Math.min(box.y + box.height, speaker.y)),
})

/** Puts a box under a point, inside the screen: for a note with no room over its speaker. */
export function placeUnder(
  from: { x: number; y: number },
  { width, height }: { width: number; height: number },
  bounds: { width: number; height: number },
): Box {
  return {
    x: Math.max(8, Math.min(bounds.width - width - 8, from.x - width / 2)),
    y: Math.min(bounds.height - height - 8, from.y),
    width,
    height,
  }
}

/**
 * Puts a box above its speaker, inside the screen. It takes a place close by that covers nothing;
 * failing that, it weighs what a place would cover against how far it strays from the speaker. A
 * bubble already up passes `held`, its offset from the speaker, and stays there unless another bubble
 * or something firm is in the way: guests walking about must not make it hop. It never rises above
 * `top`.
 */
export function placeBubble(
  anchor: { x: number; y: number },
  size: { width: number; height: number },
  bounds: { width: number; height: number },
  taken: Box[],
  avoid: Obstacle[] = [],
  held?: { x: number; y: number },
  top = 8,
): Box {
  const { width, height } = size
  const fit = (x: number, y: number): Box => ({
    x: Math.max(8, Math.min(bounds.width - width - 8, x)),
    y: Math.max(top, Math.min(bounds.height - height - 8, y)),
    width,
    height,
  })
  const firm = avoid.filter((other) => other.firm)
  /** A tail across something firm is as bad as the whole bubble on it. */
  const struck = (box: Box) =>
    firm.reduce((sum, other) => {
      const across = crosses(tailFrom(box, anchor), anchor, other)
      return across ? sum + width * height * other.weight : sum
    }, 0)
  // what a bubble already up will not stay over: other bubbles, and anything firm
  const inTheWay = [...taken, ...firm]
  const hidden = (box: Box) =>
    inTheWay.reduce((sum, other) => sum + overlap(box, other), 0) + struck(box)
  let kept: Box | undefined
  if (held) {
    const box = fit(anchor.x + held.x, anchor.y + held.y)
    if (!inTheWay.some((other) => clashes(box, other)) && !struck(box)) return box
    kept = box
  }
  const x = anchor.x - width / 2
  const y = anchor.y - height
  const spots = SHIFTS_Y.flatMap((sy) =>
    SHIFTS_X.map((sx) => {
      const dx = sx * (width + 8)
      const dy = sy * (height + 8)
      // below the speaker reads worse than above
      return { box: fit(x + dx, y + dy), distance: Math.hypot(dx, dy > 0 ? dy * 2 : dy) }
    }),
  ).sort((a, b) => a.distance - b.distance)

  let best = spots[0].box
  let bestCost = Infinity
  for (const { box, distance } of spots) {
    const covered =
      taken.reduce((sum, other) => sum + overlap(box, other) * BUBBLE_WEIGHT, 0) +
      avoid.reduce((sum, other) => sum + overlap(box, other) * other.weight, 0) +
      struck(box)
    // a clear place is only worth it if it is close: a long tail is hard to follow
    if (covered === 0 && distance <= height * 2) return box
    // straying costs too, or a crowded room would send bubbles far off to cover a little less
    const cost = covered + distance * width
    if (cost < bestCost) {
      best = box
      bestCost = cost
    }
  }
  // and it moves only to hide much less, or it would swap between two bad places for ever
  return kept && hidden(best) > hidden(kept) / 2 ? kept : best
}

/**
 * For a screen where every note must stay readable: a box that lies over one already placed moves to
 * `kept`, where it found room before, or else to the clear place with the shortest tail to its speaker.
 * A clear place is found whenever there is one below `top`; with none, the box stays where it was.
 */
export function clearOfNotes(
  box: Box,
  speaker: Point,
  bounds: { width: number; height: number },
  taken: Box[],
  avoid: Obstacle[],
  top: number,
  kept?: Point,
): Box {
  const { width, height } = box
  const fit = (x: number, y: number): Box => ({
    x: Math.max(8, Math.min(bounds.width - width - 8, x)),
    y: Math.max(top, Math.min(bounds.height - height - 8, y)),
    width,
    height,
  })
  const free = (spot: Box) => !taken.some((other) => clashes(spot, other))
  if (free(box)) return box
  const again = kept && fit(kept.x, kept.y)
  if (again && free(again)) return again
  // a clear place can always be slid until it touches an edge or a note, so these are enough to try
  const lefts = [box.x, speaker.x - width / 2, 8, bounds.width - width - 8]
  const tops = [box.y, speaker.y - height, top, bounds.height - height - 8]
  for (const other of taken) {
    lefts.push(other.x - width, other.x + other.width)
    tops.push(other.y - height, other.y + other.height)
  }
  let best = box
  let bestCost = Infinity
  for (const left of lefts) {
    for (const up of tops) {
      const spot = fit(left, up)
      if (!free(spot)) continue
      const tail = tailFrom(spot, speaker)
      const cost =
        avoid.reduce((sum, other) => sum + overlap(spot, other) * other.weight, 0) +
        Math.hypot(tail.x - speaker.x, tail.y - speaker.y) * width
      if (cost < bestCost) {
        best = spot
        bestCost = cost
      }
    }
  }
  return best
}

/** The side of a bubble its tail leaves from; null when the bubble already covers its speaker's head. */
export function tailEdge(box: Box, x: number, y: number) {
  if (x < box.x) return 'left'
  if (x > box.x + box.width) return 'right'
  if (y > box.y + box.height) return 'bottom'
  return y < box.y ? 'top' : null
}

export interface NameTag {
  text: string
  x: number
  y: number
  width: number
  /** Shown however crowded it is. */
  keep?: boolean
}

/** How much of a name may lie over other people before it is left out. */
const NAME_COVER = 0.35

/** Leaves out names that would sit on top of somebody else; `bodies` is one box per tag, its owner's. */
export function uncrowdedNames<T extends NameTag>(
  tags: T[],
  bodies: Box[],
  lineHeight: number,
): T[] {
  return tags.filter((tag, own) => {
    if (tag.keep) return true
    const name = { x: tag.x - tag.width / 2, y: tag.y, width: tag.width, height: lineHeight }
    const limit = name.width * name.height * NAME_COVER
    let covered = 0
    return bodies.every((body, i) => i === own || (covered += overlap(name, body)) <= limit)
  })
}

/**
 * A nickname that would cross others drops to just under them; if it is taken there too, or no longer
 * near its owner, it is left out, so a name shows wherever there is room for it. Kept names are placed
 * first and never left out.
 */
export function placeNames<T extends NameTag>(tags: T[], lineHeight: number): T[] {
  const placed: T[] = []
  // one line down is clear of the line above, whatever is lost to rounding
  const inTheWay = (tag: T, y: number) =>
    placed.filter(
      (other) =>
        Math.abs(other.x - tag.x) < (other.width + tag.width) / 2 &&
        Math.abs(other.y - y) < lineHeight * 0.98,
    )
  const order = (a: T, b: T) => Number(!!b.keep) - Number(!!a.keep) || a.y - b.y || a.x - b.x
  for (const tag of [...tags].sort(order)) {
    const above = inTheWay(tag, tag.y).map((other) => other.y)
    const y = above.length ? Math.max(...above) + lineHeight : tag.y
    const free = !inTheWay(tag, y).length && (tag.keep || y - tag.y < lineHeight * 1.5)
    if (free || tag.keep) placed.push({ ...tag, y: free ? y : tag.y })
  }
  // kept names last, so they are drawn on top
  return placed.sort((a, b) => Number(!!a.keep) - Number(!!b.keep))
}
