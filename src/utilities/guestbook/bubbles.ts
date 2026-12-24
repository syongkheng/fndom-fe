/** Which speech bubbles are up: at most `MAX_BUBBLES`, the rest queue; idle messages take turns. */
import type { GuestbookWallMessage } from '@/interfaces/Guestbook.model'

export const MAX_BUBBLES = 5
export const BUBBLE_MS = 10_000
/** Old messages brought back while nothing new is waiting. */
const IDLE_BUBBLES = 2
const IDLE_GAP_MS = 4000
/** A message that just left the screen is not brought straight back. */
const REPEAT_GAP_MS = 15_000
/** Greetings leave room for new messages, and one guest cannot keep pressing theirs up. */
const MAX_GREETINGS = 3
const GREET_COOLDOWN_MS = 15_000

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
      this.show(queue.splice(next, 1)[0], greeting)
    }
  }

  private show(message: GuestbookWallMessage, greeting: boolean): void {
    this.visible.push({
      messageId: message.id,
      guestId: message.guestId,
      text: message.publicText,
      greeting,
      remaining: BUBBLE_MS,
    })
  }
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

const overlap = (a: Box, b: Box) =>
  Math.max(0, Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y))

/** Puts a box above its speaker, inside the screen, moving it aside if it would cover another. */
export function placeBubble(
  anchor: { x: number; y: number },
  size: { width: number; height: number },
  bounds: { width: number; height: number },
  taken: Box[],
): Box {
  const { width, height } = size
  const fit = (x: number, y: number): Box => ({
    x: Math.max(8, Math.min(bounds.width - width - 8, x)),
    y: Math.max(8, Math.min(bounds.height - height - 8, y)),
    width,
    height,
  })
  const x = anchor.x - width / 2
  const y = anchor.y - height
  const shifts = [0, -1, 1, -2, 2]
  let best = fit(x, y)
  let bestOverlap = Infinity
  for (const sy of [0, -1, 1, -2, 2]) {
    for (const sx of shifts) {
      const box = fit(x + sx * (width + 8) * 0.55, y + sy * (height + 8))
      const covered = taken.reduce((sum, other) => sum + overlap(box, other), 0)
      if (covered === 0) return box
      if (covered < bestOverlap) {
        best = box
        bestOverlap = covered
      }
    }
  }
  return best
}

export interface NameTag {
  text: string
  x: number
  y: number
  width: number
}

/** Nicknames that would cross drop one line; if that is taken too, they are left out. */
export function placeNames<T extends NameTag>(tags: T[], lineHeight: number): T[] {
  const placed: T[] = []
  for (const tag of [...tags].sort((a, b) => a.y - b.y || a.x - b.x)) {
    for (const y of [tag.y, tag.y + lineHeight]) {
      const crosses = placed.some(
        (other) =>
          Math.abs(other.x - tag.x) < (other.width + tag.width) / 2 &&
          Math.abs(other.y - y) < lineHeight,
      )
      if (crosses) continue
      placed.push({ ...tag, y })
      break
    }
  }
  return placed
}
