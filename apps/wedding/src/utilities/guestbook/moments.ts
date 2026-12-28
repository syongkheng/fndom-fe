/**
 * The day's moments: which one is playing, how far it has got, and where that puts the couple. No
 * DOM in here; `festivities.ts` draws what goes with each.
 */
import { GAP_MS, MOMENT_MS, MOMENTS, needsCouple } from '@/constants/Guestbook'
import type { GuestbookCue, GuestbookMoment, GuestbookStage } from '@/interfaces/Guestbook.model'
import { COUPLE_HEIGHT, COUPLE_WIDTH, STAND, type Pose } from './couple'
import { COUPLE_WALK_FROM, COUPLE_WALK_MS, coupleWaves, FADE_MS } from './farewell'
import { pavilionBox, toArt } from './garden'
import { banquetSpots } from './pavilion'
import { pixel, type Area, type Point, type WorldLayout } from './world'

const DUSK_MS = 1500

const pick = (ids: number[], random: () => number) =>
  ids.length ? ids[Math.floor(random() * ids.length)]! : null

export class Director {
  moment: GuestbookMoment | null = null
  elapsed = 0
  /** Counts moments started, so a screen can tell one playing from the next. */
  serial = 0
  /** Counts moments cut short by hand. */
  stops = 0
  /** The lights, switched by hand. The finale and the farewell bring their own evening. */
  evening = false
  /** How far into evening it is now, 0 to 1. */
  dusk = 0
  /** The guest the bouquet is thrown to. */
  catcher: number | null = null
  /** Where the couple are. A moment that is played has them there; a live press may be refused. */
  stage: GuestbookStage = 'here'
  /** Counts the stage being reset by hand. */
  resets = 0
  private queue: GuestbookMoment[] = []
  private wait = 0

  /** Whether the whole day is being played through. */
  get playingAll(): boolean {
    return this.queue.length > 0
  }

  /** What is to follow the march-in: waiting while the couple walk, and in the pause after. */
  get waiting(): GuestbookMoment | null {
    return !this.moment || this.moment === 'march' ? (this.queue[0] ?? null) : null
  }

  /**
   * Whether the guests' notes wait: while the couple travel the room, when a note would have to keep
   * getting out of their way, while the camera is out, and while the room empties.
   */
  get holdsNotes(): boolean {
    const { moment, elapsed } = this
    return (
      moment === 'march' ||
      moment === 'dance' ||
      moment === 'farewell' ||
      (moment === 'photo' && elapsed > 3200)
    )
  }

  /** Evening: switched on by hand, brought by the finale, or the end of the day. */
  get dark(): boolean {
    const { evening, moment, stage } = this
    return evening || moment === 'finale' || moment === 'farewell' || stage === 'gone'
  }

  /** Whether a press of `cue` must wait for the march-in: the couple are not there to play it. */
  refuses(cue: GuestbookCue): boolean {
    return this.stage !== 'here' && needsCouple(cue)
  }

  play(cue: GuestbookCue, guests: Iterable<number>, random: () => number = Math.random): void {
    if (cue === 'lights') {
      this.evening = !this.evening
      return
    }
    if (cue === 'reset') {
      this.resets++
      this.clear()
      return
    }
    // a newer server may know moments this screen does not
    if (cue !== 'stop' && !(MOMENTS as readonly string[]).includes(cue)) return
    this.queue = []
    if (cue === 'stop') {
      if (this.moment) this.stops++
      this.moment = null
    } else this.start(cue, guests, random)
  }

  /** The whole day, one moment after another. */
  playAll(guests: Iterable<number>): void {
    this.play(MOMENTS[0], guests)
    this.queue = MOMENTS.slice(1)
  }

  /** The couple off the stage again, with nothing playing or waiting. */
  clear(): void {
    this.queue = []
    this.moment = null
    this.catcher = null
    this.stage = 'away'
  }

  /** Plays `moment` once what is playing has ended, in place of anything else that was waiting. */
  after(moment: GuestbookMoment): void {
    this.queue = [moment]
  }

  /** Takes a moment up part way through, as on a screen opened again while it plays. */
  resume(moment: GuestbookMoment, elapsed: number): void {
    this.moment = moment
    this.elapsed = elapsed
    this.stage = 'here'
  }

  private start(moment: GuestbookMoment, guests: Iterable<number>, random: () => number): void {
    this.stage = 'here'
    this.moment = moment
    this.elapsed = 0
    this.serial++
    this.catcher = moment === 'bouquet' ? pick([...guests], random) : null
  }

  tick(elapsedMs: number, guests: Iterable<number>): void {
    if (this.moment) {
      // whoever was to catch the flowers has been removed before they landed: they go to someone else
      if (this.catcher !== null && this.elapsed < THROW_MS + FLIGHT_MS) {
        const here = [...guests]
        if (!here.includes(this.catcher)) this.catcher = pick(here, Math.random)
      }
      this.elapsed += elapsedMs
      if (this.elapsed >= MOMENT_MS[this.moment]) {
        if (this.moment === 'farewell') this.stage = 'gone'
        this.moment = null
        this.wait = GAP_MS
      }
    } else if (this.queue.length) {
      this.wait -= elapsedMs
      if (this.wait <= 0) this.start(this.queue.shift()!, guests, Math.random)
    }
    const dark = this.dark ? 1 : 0
    const step = elapsedMs / DUSK_MS
    this.dusk =
      dark > this.dusk ? Math.min(dark, this.dusk + step) : Math.max(dark, this.dusk - step)
  }
}

/**
 * Half the space between the couple as they stand, near enough to hold hands. They are side by side
 * all day: nothing they do takes them further apart than this.
 */
export const APART = 13
/** And as they dance or look at their rings. */
const CLOSE = 12
/** And as they kiss, close enough for their heads to meet. */
const KISSING = 11

/** Where things happen, in art pixels. */
export interface Marks {
  /** Between the couple's feet, as they stand in the rotunda. */
  home: Point
  /** Where they set out from to walk in: straight down the carpet from home, and still out of sight. */
  door: Point
  cake: Point
  tower: Point
}

export function marks(layout: WorldLayout): Marks {
  const u = pixel(layout)
  const house = toArt(pavilionBox(layout), u)
  const home = {
    x: Math.round(house.x + house.width / 2),
    y: Math.round(house.y + house.height),
  }
  const door = { x: home.x, y: Math.ceil(layout.height / u) + COUPLE_HEIGHT + 1 }
  return { home, door, ...banquetSpots(house) }
}

export interface Partner {
  x: number
  y: number
  pose: Pose
  /** Turned the other way, for a twirl. */
  turned?: boolean
}

export interface Couple {
  bride: Partner
  groom: Partner
}

const STRIDE: Pose['step'][] = [1, 0, 2, 0]
const stride = (t: number) => STRIDE[Math.floor(t / 180) % STRIDE.length]

/** How far a change that starts at `from` and takes `length` has got, eased, 0 to 1. */
export function ramp(t: number, from: number, length: number): number {
  const p = Math.max(0, Math.min(1, (t - from) / length))
  return p * p * (3 - 2 * p)
}

const mix = (a: number, b: number, p: number) => a + (b - a) * p

function pair(at: Point, gap: number, pose: Partial<Pose> = {}): Couple {
  return {
    bride: { x: Math.round(at.x - gap), y: Math.round(at.y), pose: { ...STAND, ...pose } },
    groom: { x: Math.round(at.x + gap), y: Math.round(at.y), pose: { ...STAND, ...pose } },
  }
}

/** The walk in: a moment for the guests to clear the carpet first, and an arrival to hold at the end. */
export const MARCH_FROM = 1200
const MARCH_MS = MOMENT_MS.march - MARCH_FROM - 2400

/** Hand in hand up the middle of the carpet, the whole way. */
function march(t: number, m: Marks): Couple {
  const p = Math.max(0, Math.min(1, (t - MARCH_FROM) / MARCH_MS))
  const at = { x: m.home.x, y: mix(m.door.y, m.home.y, p) }
  return pair(at, APART, { arm: 'reach', step: p > 0 && p < 1 ? stride(t) : 0 })
}

/** How long the cake takes to be wheeled in, and out again. */
const CAKE_ROLL = 2000
/** Whether the knife is out, `t` ms into the cutting. */
export const cutting = (t: number) => t > 2100 && t < 7600

/**
 * Where the cake is cut: at the groom's side and clear of him. Nothing is ever wheeled in front of the
 * couple, or stood between them.
 */
export const cakeStop = ({ home, cake }: Marks): Point => ({
  x: Math.min(cake.x, home.x + APART + 28),
  y: home.y + 2,
})

/** Where the cake stands: beside the rotunda, but for when it is wheeled to the couple to be cut. */
export function cakeAt(
  { moment, elapsed: t }: Pick<Director, 'moment' | 'elapsed'>,
  m: Marks,
  still = false,
): Point {
  if (moment !== 'cake') return m.cake
  const stop = cakeStop(m)
  const p = still ? 1 : ramp(t, 0, CAKE_ROLL) - ramp(t, MOMENT_MS.cake - CAKE_ROLL, CAKE_ROLL)
  return { x: Math.round(mix(m.cake.x, stop.x, p)), y: Math.round(mix(m.cake.y, stop.y, p)) }
}

/** Hand in hand all the while, his other hand on the knife. */
function cutCake(t: number, m: Marks): Couple {
  const couple = pair(m.home, APART, { arm: 'reach' })
  if (cutting(t)) couple.groom.pose = { ...couple.groom.pose, arm: 'cut' }
  return couple
}

/** When in the first dance the bride twirls. */
const TWIRL = { every: 4500, from: 3600 }

function dance(t: number, m: Marks, still: boolean): Couple {
  const close = ramp(t, 0, 1000) - ramp(t, MOMENT_MS.dance - 1000, 1000)
  const sway = still ? 0 : Math.round(Math.sin(t / 650) * 7 * close)
  const couple = pair({ x: m.home.x + sway, y: m.home.y }, mix(APART, CLOSE, close), {
    arm: 'reach',
  })
  const turning = !still && t % TWIRL.every > TWIRL.from && t < MOMENT_MS.dance - 1500
  if (turning) {
    couple.bride.turned = Math.floor(t / 140) % 2 === 0
    couple.bride.pose = { ...couple.bride.pose, step: stride(t), arm: 'rest' }
    couple.groom.pose = { ...couple.groom.pose, arm: 'raise' }
  }
  return couple
}

/** When the bouquet leaves the bride's hand, and how long it is in the air. */
export const THROW_MS = 1700
export const FLIGHT_MS = 2000

function toss(t: number, m: Marks, anyone: boolean): Couple {
  const couple = pair(m.home, APART)
  if (t > 900 && t < THROW_MS + 500) couple.bride.pose = { ...STAND, arm: 'raise' }
  // with nobody to catch it, she holds on to it
  if (t >= THROW_MS && anyone) couple.bride.pose = { ...couple.bride.pose, bouquet: false }
  if (t > THROW_MS + FLIGHT_MS) couple.groom.pose = { ...STAND, arm: 'raise' }
  return couple
}

/** They see their guests off from the stage, wave to the room, and go down the carpet, last of all. */
function farewell(t: number, m: Marks, still: boolean): Couple {
  // with less motion they have faded from the stage rather than walk
  if (still) {
    if (t >= COUPLE_WALK_FROM + FADE_MS) return pair(m.door, APART)
    return pair(m.home, APART, { arm: coupleWaves(t, still) ? 'wave' : 'reach' })
  }
  const p = Math.max(0, Math.min(1, (t - COUPLE_WALK_FROM) / COUPLE_WALK_MS))
  const at = { x: m.home.x, y: mix(m.home.y, m.door.y, p) }
  const arm = p === 0 && coupleWaves(t, still) ? 'wave' : 'reach'
  return pair(at, APART, { arm, step: p > 0 && p < 1 ? stride(t) : 0 })
}

/** How much of the couple is to be seen: only a screen asking for less motion ever fades them. */
export const coupleAlpha = (
  { moment, elapsed }: Pick<Director, 'moment' | 'elapsed'>,
  still: boolean,
) => (still && moment === 'farewell' ? 1 - ramp(elapsed, COUPLE_WALK_FROM, FADE_MS) : 1)

/**
 * Where the couple are now: while they are not on the stage, below the foot of the screen, out of
 * sight.
 */
export function coupleNow(
  director: Pick<Director, 'stage' | 'moment' | 'elapsed' | 'catcher'>,
  m: Marks,
  still = false,
): Couple {
  if (director.stage !== 'here') return pair(m.door, APART)
  return coupleAt(director.moment, director.elapsed, m, still, director.catcher !== null)
}

/**
 * Where the couple are and how they stand, `t` ms into `moment`. `still` is for people who asked for
 * less motion: they are shown where each moment happens without travelling there.
 */
export function coupleAt(
  moment: GuestbookMoment | null,
  t: number,
  m: Marks,
  still = false,
  anyone = true,
): Couple {
  switch (moment) {
    case 'march':
      return still ? pair(m.home, APART, { arm: 'reach' }) : march(t, m)
    case 'rings': {
      const close = ramp(t, 0, 900) - ramp(t, MOMENT_MS.rings - 900, 900)
      return pair(m.home, mix(APART, CLOSE, close), { arm: 'reach' })
    }
    case 'kiss': {
      const close = ramp(t, 0, 1000) - ramp(t, MOMENT_MS.kiss - 1000, 1000)
      const lean = t > 1100 && t < MOMENT_MS.kiss - 1100
      return pair(m.home, mix(APART, KISSING, close), { arm: 'reach', lean })
    }
    case 'toast': {
      const up = t > 700 && t < MOMENT_MS.toast - 600
      return pair(m.home, APART, up ? { arm: 'raise', bouquet: false } : {})
    }
    case 'cake':
      return cutCake(t, m)
    case 'dance':
      return dance(t, m, still)
    case 'bouquet':
      return toss(t, m, anyone)
    case 'photo':
      return pair(m.home, APART, { arm: 'reach' })
    case 'finale': {
      const close = ramp(t, 10_000, 600) - ramp(t, 13_400, 600)
      const lean = t > 10_600 && t < 13_400
      return pair(m.home, mix(APART, KISSING, close), { arm: 'reach', lean })
    }
    case 'farewell':
      return farewell(t, m, still)
    default:
      return pair(m.home, APART)
  }
}

const areas = new WeakMap<Marks, Map<string, Area>>()

/**
 * Everywhere the couple will be while a moment plays, or between moments, and straight above that, in
 * art pixels. Notes keep off all of it: following the couple about, they would hop with every step.
 */
export function coupleArea(moment: GuestbookMoment | null, m: Marks, still = false): Area {
  let known = areas.get(m)
  if (!known) areas.set(m, (known = new Map()))
  const key = `${moment} ${still}`
  let area = known.get(key)
  if (!area) {
    let left = Infinity
    let right = -Infinity
    let foot = 0
    for (let t = 0; t <= (moment ? MOMENT_MS[moment] : 0); t += 100) {
      const { bride, groom } = coupleAt(moment, t, m, still)
      left = Math.min(left, bride.x - COUPLE_WIDTH / 2, groom.x - COUPLE_WIDTH / 2)
      right = Math.max(right, bride.x + COUPLE_WIDTH / 2, groom.x + COUPLE_WIDTH / 2)
      foot = Math.max(foot, bride.y, groom.y)
    }
    // to the top of the screen, or a note above them would trail its tail down through their faces
    known.set(key, (area = { x: left, y: 0, width: right - left, height: foot }))
  }
  return area
}
