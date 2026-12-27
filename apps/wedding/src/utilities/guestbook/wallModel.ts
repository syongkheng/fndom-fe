/**
 * The wall's state: applies server messages and advances movement, bubbles and the day's moments.
 * No DOM in here.
 */
import type {
  GuestbookCue,
  GuestbookGuest,
  GuestbookState,
  GuestbookWallMessage,
  GuestbookWallServerMessage,
} from '@/interfaces/Guestbook.model'
import { HI_MS, HOP_MS } from '@/constants/Guestbook'
import { BubbleQueue } from './bubbles'
import { Director } from './moments'
import {
  crosses,
  doorSpot,
  inside,
  stepsApart,
  walkFloor,
  wayTo,
  type Area,
  type Point,
} from './world'

/** How long a name is sure to show after its guest moved, waved or spoke. */
const NAME_MS = 6000
/** How long an arrow shows a guest which one is theirs: after a press, and as they walk in. */
const POINT_MS = 5000
const ARRIVE_MS = 12_000
/** How long the arch greets each arrival by name; a queue of them is greeted faster. */
const WELCOME_MS = 3600
const HURRY_MS = 1500
/** A walk from the entrance, in floor fractions per millisecond. */
const STROLL = { x: 0.00012, y: 0.00025 }
/** Well past the longest walk. */
const GIVE_UP_MS = 40_000
/** People this many steps from everyone else can be seen, if not in full. */
const ELBOW_ROOM = 1.5
/** Extras stroll by themselves: a rest, then a few steps one way, at the pace of a held arrow. */
const REST_MS = { from: 3000, to: 10_000 }
const STEPS = { from: 2, to: 6 }
const STEP_MS = 250
const DIRECTIONS = ['up', 'down', 'left', 'right'] as const
/** Between the waves and jumps of a guest nobody is steering. */
const GESTURE_MS = { from: 8000, to: 40_000 }

/** A character the owner added for atmosphere: nameless, which no guest can be. */
export const isExtra = (guest: GuestbookGuest) => !guest.nickname

export interface WallActor {
  guest: GuestbookGuest
  /** Their own standing place, kept for as long as they are here. */
  slot: number
  /** Where their phone has walked them to; null while they keep their standing place. */
  walkedTo: Point | null
  /** Where the sprite is drawn now, in floor fractions. */
  position: Point
  moving: boolean
  /** On the way from the entrance to their place. */
  strolling: boolean
  /** How long they have been on that way. */
  strolled: number
  hiRemaining: number
  /** Left of their jump; 0 while they stand. */
  hopRemaining: number
  nameRemaining: number
  pointRemaining: number
  /** A stroll of its own, as an extra takes: the time to its next step and the steps left. */
  wander?: { wait: number; steps: number; direction: (typeof DIRECTIONS)[number] }
  /** The time to a wave or a jump of its own. */
  whim?: number
}

export class WallModel {
  state: GuestbookState = { title: '', tableCount: 0, isOpen: false, isPaused: false }
  actors = new Map<number, WallActor>()
  messages = new Map<number, GuestbookWallMessage>()
  bubbles = new BubbleQueue()
  director = new Director()
  /** Who the arch is greeting, and who it has yet to. */
  welcomed: WallActor | null = null
  private arrivals: WallActor[] = []
  private welcoming = 0
  private loaded = false
  /** Standing places and the highest an avatar may stand, once the screen is laid out. */
  private spots: Point[] = []
  private top = 0
  private walls: Area[] = []
  private aisle: Area | null = null

  /** `lively`: guests stroll, wave and jump by themselves, as for a day played back. */
  constructor(
    private random: () => number = Math.random,
    private lively = false,
  ) {}

  /** Whether this one goes about by itself. */
  private strolls({ guest }: WallActor): boolean {
    return this.lively || isExtra(guest)
  }

  setFloor(spots: Point[], top: number, walls: Area[] = [], aisle: Area | null = null): void {
    this.spots = spots
    this.top = top
    this.walls = walls
    this.aisle = aisle
    for (const actor of this.actors.values()) {
      // a resized screen can leave a stroller on the carpet or in a pond: back to its own place
      if (this.strolls(actor) && actor.walkedTo && this.barred(this.target(actor))) {
        actor.walkedTo = null
      }
      if (!actor.strolling) actor.position = this.target(actor)
    }
  }

  /** Where an extra may not be: in a pond or a hedge, or on the couple's carpet. */
  private barred(at: Point): boolean {
    return (!!this.aisle && inside(at, this.aisle)) || this.walls.some((wall) => inside(at, wall))
  }

  /** The people the bouquet can be thrown to: never an extra. */
  protected *catchers(): Generator<number> {
    for (const { guest } of this.actors.values()) if (!isExtra(guest)) yield guest.id
  }

  apply(message: GuestbookWallServerMessage): void {
    switch (message.type) {
      case 'snapshot':
        this.setState(message)
        this.applySnapshot(message.guests, message.messages)
        break
      case 'event_updated':
        this.setState(message)
        break
      case 'guest_joined':
      case 'guest_updated':
        this.upsertGuest(message.guest)
        break
      case 'guest_removed':
        this.actors.delete(message.guestId)
        for (const m of this.messages.values()) {
          if (m.guestId === message.guestId) this.messages.delete(m.id)
        }
        this.bubbles.removeGuest(message.guestId)
        break
      case 'message_added': {
        const added = message.message
        if (!this.actors.has(added.guestId) || this.messages.has(added.id)) break
        this.messages.set(added.id, added)
        this.bubbles.push(added)
        this.actors.get(added.guestId)!.nameRemaining = NAME_MS
        break
      }
      case 'message_removed':
        this.messages.delete(message.messageId)
        this.bubbles.removeMessage(message.messageId)
        break
      case 'action':
        this.act(message.guestId, message.action)
        break
      case 'cue':
        this.play(message.cue)
        break
    }
  }

  /** One of the day's moments, sent by the couple's phone or picked at the screen itself. */
  play(cue: GuestbookCue): void {
    this.director.play(cue, this.catchers())
  }

  playAll(): void {
    this.director.playAll(this.catchers())
  }

  /** The couple are walking in, and the carpet is theirs. */
  private get marching(): boolean {
    return this.director.moment === 'march'
  }

  private setState({ title, tableCount, isOpen, isPaused }: GuestbookState): void {
    this.state = { title, tableCount, isOpen, isPaused }
  }

  private applySnapshot(guests: GuestbookGuest[], messages: GuestbookWallMessage[]): void {
    const ids = new Set(guests.map((g) => g.id))
    for (const id of this.actors.keys()) if (!ids.has(id)) this.actors.delete(id)
    for (const guest of guests) this.upsertGuest(guest)

    const fresh = messages.filter((m) => !this.messages.has(m.id))
    this.messages = new Map(messages.map((m) => [m.id, m]))
    this.bubbles.retain(messages)
    // after a reconnect, show what was missed; on first load the old messages take turns instead
    if (this.loaded) for (const m of fresh) this.bubbles.push(m)
    this.loaded = true
  }

  private upsertGuest(guest: GuestbookGuest): void {
    const actor = this.actors.get(guest.id)
    if (actor) {
      actor.guest = guest
      return
    }
    const taken = new Set([...this.actors.values()].map((a) => a.slot))
    let slot = 0
    while (taken.has(slot)) slot++
    // whoever was here when the wall opened is already in place; later arrivals walk in, unless that
    // would be in front of the couple. An extra walks in too, but nobody is told of it
    const arrives = this.loaded && !isExtra(guest)
    const added: WallActor = {
      guest,
      slot,
      walkedTo: null,
      position: doorSpot(guest.id),
      moving: false,
      strolling: this.loaded && !this.marching,
      strolled: 0,
      hiRemaining: 0,
      hopRemaining: 0,
      nameRemaining: arrives ? ARRIVE_MS : 0,
      pointRemaining: arrives ? ARRIVE_MS : 0,
    }
    if (arrives) this.arrivals.push(added)
    if (!added.strolling) added.position = this.target(added)
    this.actors.set(guest.id, added)
  }

  target({ guest, slot, walkedTo }: WallActor): Point {
    if (walkedTo) return { x: walkedTo.x, y: Math.max(this.top, walkedTo.y) }
    return this.spots.length ? this.spots[slot % this.spots.length] : doorSpot(guest.id)
  }

  private act(guestId: number, action: string): void {
    const actor = this.actors.get(guestId)
    if (!actor || this.state.isPaused) return
    actor.nameRemaining = NAME_MS
    if (action === 'up' || action === 'down' || action === 'left' || action === 'right') {
      actor.pointRemaining = POINT_MS
      // a press takes over from the stroll, from wherever it has got to
      const from = actor.strolling ? actor.position : this.target(actor)
      const next = walkFloor(from, action, this.top)
      // a press into a pond or a hedge goes nowhere, and nor does one across the couple's path
      const barred =
        this.walls.some((wall) => inside(next, wall)) ||
        (this.marching && !!this.aisle && crosses(from, next, this.aisle))
      actor.walkedTo = barred ? from : next
      actor.strolling = false
    } else if (action === 'say_hi') {
      actor.hiRemaining = HI_MS
    } else if (action === 'jump') {
      // in the air already: they land before they can jump again
      actor.hopRemaining ||= HOP_MS
    } else if (action === 'say_greeting') {
      let newest: GuestbookWallMessage | undefined
      for (const m of this.messages.values()) {
        if (m.guestId === guestId && (!newest || m.id > newest.id)) newest = m
      }
      if (newest) this.bubbles.greet(newest)
    }
  }

  /**
   * Here come the couple: whoever is on the carpet goes to the nearest place with nobody about, or in a
   * crowd to the one with the most room, so as not to be lost behind someone. An arrow shows a guest where.
   */
  private makeWay(actor: WallActor): void {
    actor.strolling = false
    const from = this.target(actor)
    if (!this.aisle || !inside(from, this.aisle)) return
    const others = [...this.actors.values()].filter((other) => other !== actor)
    const taken = others.map((other) => this.target(other))
    const [best] = this.spots
      .map((spot) => ({
        spot,
        room: taken.reduce((room, place) => Math.min(room, stepsApart(spot, place)), ELBOW_ROOM),
        away: stepsApart(from, spot),
      }))
      .sort((a, b) => b.room - a.room || a.away - b.away)
    actor.walkedTo = best?.spot ?? null
    if (!isExtra(actor.guest)) actor.pointRemaining = POINT_MS
  }

  /**
   * One step of a stroll, when its time has come. It never steps into a pond or a hedge, nor onto or
   * across the carpet, which is the couple's.
   */
  private wander(actor: WallActor, elapsedMs: number): void {
    const rest = () => REST_MS.from + this.random() * (REST_MS.to - REST_MS.from)
    const stroll = (actor.wander ??= { wait: rest(), steps: 0, direction: 'up' })
    stroll.wait -= elapsedMs
    if (stroll.wait > 0) return
    if (!stroll.steps) {
      stroll.steps = STEPS.from + Math.floor(this.random() * (STEPS.to - STEPS.from + 1))
      stroll.direction = DIRECTIONS[Math.floor(this.random() * DIRECTIONS.length)]
    }
    const from = this.target(actor)
    const next = walkFloor(from, stroll.direction, this.top)
    const barred = this.barred(next) || (!!this.aisle && crosses(from, next, this.aisle))
    if (!barred) actor.walkedTo = next
    // blocked: that stroll is over, and it rests before trying another way
    stroll.steps = barred ? 0 : stroll.steps - 1
    stroll.wait = stroll.steps ? STEP_MS : rest()
  }

  /** A wave or a jump now and then, of its own accord. */
  private gesture(actor: WallActor, elapsedMs: number): void {
    const wait = () => GESTURE_MS.from + this.random() * (GESTURE_MS.to - GESTURE_MS.from)
    actor.whim = (actor.whim ?? wait()) - elapsedMs
    if (actor.whim > 0) return
    if (this.random() < 0.5) actor.hiRemaining = HI_MS
    else actor.hopRemaining ||= HOP_MS
    actor.whim = wait()
  }

  /** The arch's sign: each arrival in turn, leaving out whoever has been removed since. */
  private greetArrivals(elapsedMs: number): void {
    const here = (actor: WallActor) => this.actors.get(actor.guest.id) === actor
    this.welcoming -= elapsedMs
    if (this.welcomed && this.welcoming > 0 && here(this.welcomed)) return
    this.arrivals = this.arrivals.filter(here)
    this.welcomed = this.arrivals.shift() ?? null
    this.welcoming = this.arrivals.length > 2 ? HURRY_MS : WELCOME_MS
  }

  /** A welcome at the arch or a new note is still waiting its turn, or a new note is still up. */
  get busy(): boolean {
    return this.arrivals.length > 0 || this.bubbles.busy
  }

  tick(elapsedMs: number): void {
    // the couple's own moments go on even while guests' messages are paused
    this.director.tick(elapsedMs, this.catchers())
    const glide = Math.min(1, elapsedMs / 180)
    for (const actor of this.actors.values()) {
      if (this.marching) this.makeWay(actor)
      else if (this.strolls(actor) && !actor.strolling && !this.state.isPaused) {
        this.wander(actor, elapsedMs)
      }
      if (this.lively && !actor.strolling) this.gesture(actor, elapsedMs)
      const goal = this.target(actor)
      const to = actor.strolling ? wayTo(actor.position, goal, this.walls) : goal
      const dx = to.x - actor.position.x
      const dy = to.y - actor.position.y
      const away = Math.abs(dx) + Math.abs(dy) > 0.005
      const held = actor.strolling && this.state.isPaused
      let share = glide
      if (actor.strolling) {
        const left = Math.max(Math.abs(dx) / STROLL.x, Math.abs(dy) / STROLL.y)
        share = held ? 0 : left > elapsedMs ? elapsedMs / left : 1
        if (!held) actor.strolled += elapsedMs
        // arrived, or caught on a corner they cannot get round: then they are simply put there
        if ((share === 1 && to === goal) || actor.strolled > GIVE_UP_MS) actor.strolling = false
      }
      actor.moving = away && !held
      actor.position = { x: actor.position.x + dx * share, y: actor.position.y + dy * share }
      actor.hiRemaining = Math.max(0, actor.hiRemaining - elapsedMs)
      actor.hopRemaining = Math.max(0, actor.hopRemaining - elapsedMs)
      actor.nameRemaining = Math.max(0, actor.nameRemaining - elapsedMs)
      actor.pointRemaining = Math.max(0, actor.pointRemaining - elapsedMs)
    }
    if (!this.state.isPaused) this.greetArrivals(elapsedMs)
    // paused, or posing for the photo: bubbles are held back, their time does not run
    if (!this.state.isPaused && !this.director.holdsNotes) {
      this.bubbles.tick(elapsedMs, [...this.messages.values()])
    }
  }
}
