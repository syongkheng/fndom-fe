/**
 * The wall's state: applies server messages and advances movement, bubbles and the day's moments.
 * No DOM in here.
 */
import type {
  GuestbookCue,
  GuestbookGuest,
  GuestbookMoment,
  GuestbookStage,
  GuestbookState,
  GuestbookWallMessage,
  GuestbookWallServerMessage,
  GuestbookWallSnapshot,
} from '@/interfaces/Guestbook.model'
import { HI_MS, HOP_MS, MOMENT_MS, MOMENTS, needsCouple } from '@/constants/Guestbook'
import { BubbleQueue } from './bubbles'
import { dayOf } from './day'
import { Director } from './moments'
import {
  crosses,
  doorSpot,
  inside,
  stepsApart,
  STROLL,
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

/** Longer than this with no time lived through, and the screen has been out of sight, not playing. */
const UNSEEN_MS = 60_000

export class WallModel {
  state: GuestbookState = { title: '', tableCount: 0, isOpen: false, isPaused: false }
  actors = new Map<number, WallActor>()
  messages = new Map<number, GuestbookWallMessage>()
  bubbles = new BubbleQueue()
  director = new Director()
  /** Those who have walked back in since everyone went home. */
  back = new Set<number>()
  /** Came while the farewell was playing: kept out of the picture until it is over. */
  private late = new Set<number>()
  /** To walk back in once the farewell is over: the late, and whoever has written meanwhile. */
  private returning = new Set<number>()
  /** Who wrote what the last snapshot brought anew, and how long ago then. */
  private unheard: { guestId: number; ago: number }[] = []
  /** The farewell being followed, by the director's serial; null with none. */
  private farewell: number | null = null
  /** When the last goodbye this screen knows of began, by its own clock. */
  private goodbyeAt = -Infinity
  /** How far the server's clock is ahead of this one; null until a snapshot says. */
  private ahead: number | null = null
  private day = dayOf(Date.now())
  private tickedAt = Date.now()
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

  /**
   * `lively`: guests stroll, wave and jump by themselves, as for a day played back. `stage`: a screen
   * of a real day starts with the couple away; a picture only for show has them there.
   */
  constructor(
    private random: () => number = Math.random,
    private lively = false,
    stage: GuestbookStage = 'here',
  ) {
    this.director.stage = stage
  }

  /** Whether they are in the room. Those on their way out in the farewell still are. */
  present(guestId: number): boolean {
    const { moment, stage } = this.director
    if (moment === 'farewell') return !this.late.has(guestId)
    return stage !== 'gone' || this.back.has(guestId)
  }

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
      case 'snapshot': {
        const first = !this.loaded
        const { serial, stops, resets } = this.director
        this.setState(message)
        this.applySnapshot(message)
        // only as the screen opens: later it knows better than what has reached the server
        if (first && !serial && !stops && !resets && message.recent) {
          this.restore(message.recent, Date.now(), Infinity, message.newcomers)
        }
        break
      }
      case 'event_updated':
        this.setState(message)
        break
      case 'guest_joined':
        this.upsertGuest(message.guest)
        break
      case 'guest_updated':
        this.upsertGuest(message.guest)
        this.comeBack(message.guest.id)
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
        // one put back up may be from before a goodbye: its writer went home with everyone else
        if (this.writtenSinceGoodbye(added.createdAt)) this.comeBack(added.guestId)
        if (!this.present(added.guestId) && !this.returning.has(added.guestId)) break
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
        this.press(message.cue)
        break
    }
  }

  /** One of the day's moments, played as it is: what a replay does with those the day kept. */
  play(cue: GuestbookCue): void {
    this.director.play(cue, this.catchers())
    this.follow()
  }

  /**
   * A moment picked now, at the screen or from the couple's phone. False where it has to wait for the
   * march-in.
   */
  press(cue: GuestbookCue): boolean {
    const { moment } = this.director
    if (this.director.refuses(cue)) return false
    // one goodbye: asked for twice, it does not start over
    if (cue === 'farewell' && moment === 'farewell') return true
    // nor are they taken off the carpet half way up it: the rest waits for them to arrive
    if (moment === 'march' && needsCouple(cue)) this.director.after(cue as GuestbookMoment)
    else this.play(cue)
    return true
  }

  playAll(): void {
    this.director.playAll(this.catchers())
    this.follow()
  }

  /** A screen left up overnight starts the next day with the couple away. */
  turnOver(now = Date.now()): void {
    const day = dayOf(now)
    if (day === this.day) return
    // a party that runs past four in the morning finishes what it is doing. What was left half done on a
    // screen out of sight all night is not that
    const { moment, playingAll } = this.director
    if ((moment || playingAll) && now - this.tickedAt < UNSEEN_MS) return
    this.day = day
    this.director.clear()
    this.follow()
  }

  /**
   * Finds out from what screens have played today where the day has got to. A screen that was cut off
   * looks only `since` so many ms back, for what it may have missed, and goes on from where it stands.
   * `newcomers` joined after the last goodbye in `recent`: they were not there to leave it.
   */
  restore(
    recent: NonNullable<GuestbookWallSnapshot['recent']>,
    now = Date.now(),
    since = Infinity,
    newcomers: readonly number[] = [],
  ): void {
    const today = dayOf(now)
    const { director } = this
    const whole = since === Infinity
    let stage: GuestbookStage = whole ? 'away' : director.stage
    /** How long ago a farewell began that nothing has since undone. */
    let farewell = !whole && director.moment === 'farewell' ? director.elapsed : null
    /** How long ago the last farewell taken from `recent` began. */
    let goodbye: number | null = null
    for (const { cue, ago } of recent) {
      if (ago > since || dayOf(now - ago) !== today) continue
      if (cue === 'stop') {
        // cut short it leaves them on the stage; a stop after its end changes nothing
        if (farewell !== null && farewell - ago < MOMENT_MS.farewell) farewell = null
      } else if (cue === 'reset') [stage, farewell] = ['away', null]
      else if (cue === 'farewell') [stage, farewell, goodbye] = ['here', ago, ago]
      else if ((MOMENTS as readonly string[]).includes(cue)) [stage, farewell] = ['here', null]
    }
    if (farewell !== null && farewell < MOMENT_MS.farewell) director.resume('farewell', farewell)
    else {
      if (farewell !== null) stage = 'gone'
      // whatever was playing went with the couple, and a goodbye cut off elsewhere ends here too
      if (stage !== 'here' || director.moment === 'farewell') director.clear()
      director.stage = stage
    }
    director.dusk = director.dark ? 1 : 0
    this.follow()
    if (goodbye !== null) {
      this.goodbyeAt = now - goodbye
      // only with that goodbye taken: counted from one already known, or long undone, they are not new
      for (const id of newcomers) {
        const actor = this.actors.get(id)
        if (!actor || isExtra(actor.guest)) continue
        // caught up with a goodbye still playing: they come in after it, like any who arrive during one
        if (director.moment === 'farewell') this.late.add(id)
        this.comeBack(id)
      }
    }
    this.welcomeWriters()
  }

  /** Keeps up with the director: who stays out of a farewell, and who walks back in after it. */
  private follow(): void {
    const { moment, serial, stage } = this.director
    // who has walked back in matters only while everyone is gone; the next goodbye takes them too
    if (stage !== 'gone') this.back.clear()
    if (moment === 'farewell') {
      if (this.farewell === serial) return
      this.farewell = serial
      this.goodbyeAt = Date.now() - this.director.elapsed
      this.arrivals = []
      this.welcomed = null
      return
    }
    if (this.farewell === null) return
    this.farewell = null
    // run its course, whoever wrote has gone with the rest; cut short, only the late are outside
    for (const id of stage === 'gone' ? this.returning : this.late) {
      const actor = this.actors.get(id)
      if (actor) this.walkIn(actor)
    }
    // whoever joined meanwhile has yet to be greeted by name
    for (const id of this.late) {
      const actor = this.actors.get(id)
      if (actor && !isExtra(actor.guest)) this.arrivals.push(actor)
    }
    this.late.clear()
    this.returning.clear()
    if (stage === 'gone') this.dropNotesOfTheGone()
  }

  /** What those who have gone home wrote is not said, nor does it hold a place from what is. */
  private dropNotesOfTheGone(): void {
    this.bubbles.retain([...this.messages.values()].filter((m) => this.present(m.guestId)))
  }

  /** Walks in from the arch, with an arrow for a guest to find themselves by. */
  private walkIn(actor: WallActor): void {
    if (this.director.stage === 'gone') this.back.add(actor.guest.id)
    actor.position = doorSpot(actor.guest.id)
    actor.strolling = !this.marching
    actor.strolled = 0
    if (!actor.strolling) actor.position = this.target(actor)
    if (!isExtra(actor.guest)) actor.nameRemaining = actor.pointRemaining = ARRIVE_MS
  }

  /** Unknown with an earlier server, which says nothing of its clock: it is taken to be. */
  private writtenSinceGoodbye(createdAt: number): boolean {
    return this.ahead === null || createdAt - this.ahead >= this.goodbyeAt
  }

  /** Joining in after going home brings them back: at once, or when the farewell is over. */
  private comeBack(guestId: number): void {
    const actor = this.actors.get(guestId)
    if (!actor) return
    if (this.director.moment === 'farewell') this.returning.add(guestId)
    else if (!this.present(guestId)) this.walkIn(actor)
  }

  /** The couple are walking in, and the carpet is theirs. */
  private get marching(): boolean {
    return this.director.moment === 'march'
  }

  private setState({ title, tableCount, isOpen, isPaused }: GuestbookState): void {
    this.state = { title, tableCount, isOpen, isPaused }
  }

  private applySnapshot({ guests, messages, now: serverNow }: GuestbookWallSnapshot): void {
    const now = serverNow ?? Date.now()
    if (serverNow !== undefined) this.ahead = serverNow - Date.now()
    const ids = new Set(guests.map((g) => g.id))
    for (const id of this.actors.keys()) if (!ids.has(id)) this.actors.delete(id)
    for (const guest of guests) this.upsertGuest(guest)

    const fresh = messages.filter((m) => !this.messages.has(m.id))
    this.messages = new Map(messages.map((m) => [m.id, m]))
    this.bubbles.retain(messages)
    // `restore` looks at who wrote again, should it find there has been a goodbye: also on first load,
    // as on a screen refreshed after one
    this.unheard = fresh.map(({ guestId, createdAt }) => ({ guestId, ago: now - createdAt }))
    // after a reconnect, show what was missed; on first load the old messages take turns instead
    if (this.loaded) for (const m of fresh) this.bubbles.push(m)
    this.welcomeWriters()
    this.loaded = true
  }

  /**
   * Whoever wrote while the screen was cut off is there to say it. Not if they wrote before a goodbye:
   * they went home with everyone else.
   */
  private welcomeWriters(): void {
    const goodbye = Date.now() - this.goodbyeAt
    for (const { guestId, ago } of this.unheard) if (ago <= goodbye) this.comeBack(guestId)
    if (this.director.stage === 'gone') this.dropNotesOfTheGone()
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
    const farewell = this.loaded && this.director.moment === 'farewell'
    const arrives = this.loaded && !isExtra(guest) && !farewell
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
    // nobody walks in against those going home; after they have gone, only guests come
    if (farewell) {
      this.late.add(guest.id)
      if (!isExtra(guest)) this.returning.add(guest.id)
    } else if (this.loaded && this.director.stage === 'gone' && !isExtra(guest)) {
      this.back.add(guest.id)
    }
  }

  target({ guest, slot, walkedTo }: WallActor): Point {
    if (walkedTo) return { x: walkedTo.x, y: Math.max(this.top, walkedTo.y) }
    return this.spots.length ? this.spots[slot % this.spots.length] : doorSpot(guest.id)
  }

  private act(guestId: number, action: string): void {
    const actor = this.actors.get(guestId)
    if (!actor || this.state.isPaused) return
    const walks = action === 'up' || action === 'down' || action === 'left' || action === 'right'
    actor.nameRemaining = NAME_MS
    if (this.director.moment === 'farewell') {
      // nobody is steered while the room says goodbye, but a guest still in it may wave as they go
      if (action === 'say_hi') actor.hiRemaining = HI_MS
      // and a message asked for brings its guest back
      if (action !== 'say_greeting') return
      this.returning.add(guestId)
    } else if (!this.present(guestId)) {
      this.walkIn(actor)
      // the press that brought them back is not also a step
      if (walks) return
    }
    if (walks) {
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
    this.tickedAt = Date.now()
    // the couple's own moments go on even while guests' messages are paused
    this.director.tick(elapsedMs, this.catchers())
    this.follow()
    const glide = Math.min(1, elapsedMs / 180)
    const leaving = this.director.moment === 'farewell'
    for (const actor of this.actors.values()) {
      // whoever is not in the room stays as they were
      if (!this.present(actor.guest.id)) continue
      if (this.marching) this.makeWay(actor)
      else if (this.strolls(actor) && !actor.strolling && !this.state.isPaused && !leaving) {
        this.wander(actor, elapsedMs)
      }
      if (this.lively && !actor.strolling && !leaving) this.gesture(actor, elapsedMs)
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
      const here = [...this.messages.values()].filter((m) => this.present(m.guestId))
      this.bubbles.tick(elapsedMs, here)
    }
  }
}
