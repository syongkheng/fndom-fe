/** The wall's state: applies server messages and advances movement and bubbles. No DOM in here. */
import type {
  GuestbookGuest,
  GuestbookState,
  GuestbookWallMessage,
  GuestbookWallServerMessage,
} from '@/interfaces/Guestbook.model'
import { BubbleQueue } from './bubbles'
import { ROAM, seatOffset, walk, type Point } from './world'

export const HI_MS = 2500

export interface WallActor {
  guest: GuestbookGuest
  /** Seat at the table, in arrival order. */
  seat: number
  /** Steps walked away from the seat, in cell fractions. */
  walked: Point
  /** Where the sprite is drawn now; glides towards seat + walked. */
  position: Point
  moving: boolean
  hiRemaining: number
}

export class WallModel {
  state: GuestbookState = { title: '', tableCount: 0, isOpen: false, isPaused: false }
  actors = new Map<number, WallActor>()
  messages = new Map<number, GuestbookWallMessage>()
  bubbles = new BubbleQueue()
  private loaded = false
  /** Highest an avatar may stand, in cell fractions: below it, its head stays out of the row above. */
  private top = -ROAM.y

  /** `height` of a sprite as a fraction of the table's area, known once the screen is laid out. */
  setSpriteHeight(height: number): void {
    this.top = Math.max(-ROAM.y, height - 0.5)
  }

  apply(message: GuestbookWallServerMessage): void {
    switch (message.type) {
      case 'snapshot':
        this.applySnapshot(message.guests, message.messages)
        this.setState(message)
        break
      case 'event_updated':
        this.setState(message)
        break
      case 'guest_joined':
      case 'guest_updated':
        this.upsertGuest(message.guest)
        this.reseat()
        break
      case 'guest_removed':
        this.actors.delete(message.guestId)
        for (const m of this.messages.values()) {
          if (m.guestId === message.guestId) this.messages.delete(m.id)
        }
        this.bubbles.removeGuest(message.guestId)
        this.reseat()
        break
      case 'message_added': {
        const added = message.message
        if (!this.actors.has(added.guestId) || this.messages.has(added.id)) break
        this.messages.set(added.id, added)
        this.bubbles.push(added)
        break
      }
      case 'message_removed':
        this.messages.delete(message.messageId)
        this.bubbles.removeMessage(message.messageId)
        break
      case 'action':
        this.act(message.guestId, message.action)
        break
    }
  }

  private setState({ title, tableCount, isOpen, isPaused }: GuestbookState): void {
    this.state = { title, tableCount, isOpen, isPaused }
  }

  private applySnapshot(guests: GuestbookGuest[], messages: GuestbookWallMessage[]): void {
    const ids = new Set(guests.map((g) => g.id))
    for (const id of this.actors.keys()) if (!ids.has(id)) this.actors.delete(id)
    for (const guest of guests) this.upsertGuest(guest)
    this.reseat()

    const fresh = messages.filter((m) => !this.messages.has(m.id))
    this.messages = new Map(messages.map((m) => [m.id, m]))
    this.bubbles.retain(messages)
    // after a reconnect, show what was missed; on first load the old messages take turns instead
    if (this.loaded) for (const m of fresh) this.bubbles.push(m)
    this.loaded = true
  }

  private upsertGuest(guest: GuestbookGuest): void {
    const actor = this.actors.get(guest.id)
    if (actor) actor.guest = guest
    else {
      this.actors.set(guest.id, {
        guest,
        seat: -1,
        walked: { x: 0, y: 0 },
        position: { x: 0, y: 0 },
        moving: false,
        hiRemaining: 0,
      })
    }
  }

  private reseat(): void {
    const seats = new Map<number, number>()
    for (const actor of [...this.actors.values()].sort((a, b) => a.guest.id - b.guest.id)) {
      const seat = seats.get(actor.guest.tableNo) ?? 0
      seats.set(actor.guest.tableNo, seat + 1)
      if (actor.seat === seat) continue
      const isNew = actor.seat < 0
      actor.seat = seat
      if (isNew) actor.position = this.target(actor)
    }
  }

  target(actor: WallActor): Point {
    const home = seatOffset(actor.seat)
    return { x: home.x + actor.walked.x, y: Math.max(this.top, home.y + actor.walked.y) }
  }

  private act(guestId: number, action: string): void {
    const actor = this.actors.get(guestId)
    if (!actor || this.state.isPaused) return
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      const home = seatOffset(actor.seat)
      // start from where the avatar is shown, so the first step away from the top edge counts
      const from = { x: actor.walked.x, y: this.target(actor).y - home.y }
      actor.walked = walk(home, from, action, this.top)
    } else if (action === 'say_hi') {
      actor.hiRemaining = HI_MS
    } else if (action === 'say_greeting') {
      let newest: GuestbookWallMessage | undefined
      for (const m of this.messages.values()) {
        if (m.guestId === guestId && (!newest || m.id > newest.id)) newest = m
      }
      if (newest) this.bubbles.greet(newest)
    }
  }

  tick(elapsedMs: number): void {
    const glide = Math.min(1, elapsedMs / 180)
    for (const actor of this.actors.values()) {
      const to = this.target(actor)
      const dx = to.x - actor.position.x
      const dy = to.y - actor.position.y
      actor.moving = Math.abs(dx) + Math.abs(dy) > 0.005
      actor.position = { x: actor.position.x + dx * glide, y: actor.position.y + dy * glide }
      actor.hiRemaining = Math.max(0, actor.hiRemaining - elapsedMs)
    }
    // paused: bubbles are held back, their time does not run
    if (!this.state.isPaused) this.bubbles.tick(elapsedMs, [...this.messages.values()])
  }
}
