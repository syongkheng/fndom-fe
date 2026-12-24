/** The wall's state: applies server messages and advances movement and bubbles. No DOM in here. */
import type {
  GuestbookGuest,
  GuestbookState,
  GuestbookWallMessage,
  GuestbookWallServerMessage,
} from '@/interfaces/Guestbook.model'
import { HI_MS } from '@/constants/Guestbook'
import { BubbleQueue } from './bubbles'
import { ENTRANCE_TABLE_NO, seatOf } from './seat'
import { entranceSpot, ROAM, seatOffset, walk, walkFloor, type Point } from './world'

export interface WallActor {
  guest: GuestbookGuest
  /** Where they are: a table number, or 0 for the entrance. */
  table: number
  /** Seat at that table (or spot at the entrance), in arrival order. */
  seat: number
  /** Steps walked away from the seat: cell fractions at a table, floor fractions at the entrance. */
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
  private atEntrance = 0
  /** Highest an avatar may stand, in cell fractions: below it, its head stays out of the row above. */
  private top = -ROAM.y

  /** Highest a guest from the entrance may stand, in floor fractions. */
  private floorTop = 0

  /** A sprite's height as a fraction of a table's area and of the floor, once the screen is laid out. */
  setSpriteHeight(height: number, floorHeight = 0): void {
    this.top = Math.max(-ROAM.y, height - 0.5)
    this.floorTop = floorHeight
  }

  apply(message: GuestbookWallServerMessage): void {
    switch (message.type) {
      case 'snapshot':
        this.setState(message)
        this.applySnapshot(message.guests, message.messages)
        break
      case 'event_updated':
        this.setState(message)
        this.reseat()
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
        table: ENTRANCE_TABLE_NO,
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
    const arrived: WallActor[] = []
    for (const actor of [...this.actors.values()].sort((a, b) => a.guest.id - b.guest.id)) {
      const table = seatOf(actor.guest.tableNo, this.state.tableCount)
      const seat = seats.get(table) ?? 0
      seats.set(table, seat + 1)
      if (actor.seat === seat && actor.table === table) continue
      const isNew = actor.seat < 0
      // sent to (or back from) the entrance: the steps were measured against another area
      const moved = !isNew && actor.table !== table
      actor.table = table
      actor.seat = seat
      if (moved) actor.walked = { x: 0, y: 0 }
      if (isNew || moved) arrived.push(actor)
    }
    // everyone there shuffles up to make room; `tick` glides them over
    this.atEntrance = seats.get(ENTRANCE_TABLE_NO) ?? 0
    for (const actor of arrived) actor.position = this.target(actor)
  }

  private home(actor: WallActor): Point {
    return actor.table === ENTRANCE_TABLE_NO ? entranceSpot(actor.seat, this.atEntrance) : seatOffset(actor.seat)
  }

  target(actor: WallActor): Point {
    const home = this.home(actor)
    const top = actor.table === ENTRANCE_TABLE_NO ? this.floorTop : this.top
    return { x: home.x + actor.walked.x, y: Math.max(top, home.y + actor.walked.y) }
  }

  private act(guestId: number, action: string): void {
    const actor = this.actors.get(guestId)
    if (!actor || this.state.isPaused) return
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      const home = this.home(actor)
      // start from where the avatar is shown, so the first step away from the top edge counts
      const from = { x: actor.walked.x, y: this.target(actor).y - home.y }
      actor.walked =
        actor.table === ENTRANCE_TABLE_NO
          ? walkFloor(home, from, action, this.floorTop)
          : walk(home, from, action, this.top)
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
