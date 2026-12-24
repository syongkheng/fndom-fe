/** Which speech bubbles are up: at most `MAX_BUBBLES`, the rest queue; idle messages take turns. */
import type { GuestbookWallMessage } from '@/interfaces/Guestbook.model'

export const MAX_BUBBLES = 5
export const BUBBLE_MS = 10_000
/** Old messages brought back while nothing new is waiting. */
const IDLE_BUBBLES = 2
const IDLE_GAP_MS = 4000

export interface Bubble {
  messageId: number
  guestId: number
  text: string
  /** Time left on screen; frozen while paused. */
  remaining: number
}

export class BubbleQueue {
  visible: Bubble[] = []
  private queue: GuestbookWallMessage[] = []
  private idleIndex = 0
  private idleWait = 0

  /** A new message or a greeting: shown as soon as there is room. One bubble per guest. */
  push(message: GuestbookWallMessage): void {
    this.queue = this.queue.filter((m) => m.guestId !== message.guestId)
    this.queue.push(message)
    const own = this.visible.find((b) => b.guestId === message.guestId)
    if (own) own.remaining = 0
  }

  removeMessage(messageId: number): void {
    this.queue = this.queue.filter((m) => m.id !== messageId)
    this.visible = this.visible.filter((b) => b.messageId !== messageId)
  }

  removeGuest(guestId: number): void {
    this.queue = this.queue.filter((m) => m.guestId !== guestId)
    this.visible = this.visible.filter((b) => b.guestId !== guestId)
  }

  /** Forget anything no longer in `messages` (after a reconnect snapshot). */
  retain(messages: GuestbookWallMessage[]): void {
    const ids = new Set(messages.map((m) => m.id))
    this.queue = this.queue.filter((m) => ids.has(m.id))
    this.visible = this.visible.filter((b) => ids.has(b.messageId))
  }

  /** Advances time. `idle` is every message that may be rotated back on screen. */
  tick(elapsedMs: number, idle: GuestbookWallMessage[]): void {
    for (const bubble of this.visible) bubble.remaining -= elapsedMs
    this.visible = this.visible.filter((b) => b.remaining > 0)

    while (this.queue.length && this.visible.length < MAX_BUBBLES) this.show(this.queue.shift()!)

    this.idleWait -= elapsedMs
    if (this.queue.length || this.visible.length >= IDLE_BUBBLES || this.idleWait > 0) return
    for (let tried = 0; tried < idle.length; tried++) {
      const message = idle[this.idleIndex++ % idle.length]
      if (this.visible.some((b) => b.guestId === message.guestId)) continue
      this.show(message)
      this.idleWait = IDLE_GAP_MS
      return
    }
  }

  private show(message: GuestbookWallMessage): void {
    this.visible.push({
      messageId: message.id,
      guestId: message.guestId,
      text: message.publicText,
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
