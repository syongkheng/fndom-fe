/**
 * The day's moments: which one is playing, how far it has got, and where that puts the couple. No
 * DOM in here; `festivities.ts` draws what goes with each.
 */
import { MOMENT_MS, MOMENTS } from '@/constants/Guestbook'
import type { GuestbookCue, GuestbookMoment } from '@/interfaces/Guestbook.model'
import { COUPLE_WIDTH, STAND, type Pose } from './couple'
import { pavilionBox, poolArt, toArt } from './garden'
import { banquetSpots } from './pavilion'
import { pixel, type Area, type Point, type WorldLayout } from './world'

/** A breath between moments when the whole day is played through. */
const GAP_MS = 2000
const DUSK_MS = 1500

const pick = (ids: number[], random: () => number) =>
  ids.length ? ids[Math.floor(random() * ids.length)]! : null

export class Director {
  moment: GuestbookMoment | null = null
  elapsed = 0
  /** Counts moments started, so a screen can tell one playing from the next. */
  serial = 0
  /** The lights, switched by hand. The finale brings its own evening. */
  evening = false
  /** How far into evening it is now, 0 to 1. */
  dusk = 0
  /** The guest the bouquet is thrown to. */
  catcher: number | null = null
  private queue: GuestbookMoment[] = []
  private wait = 0

  /** Whether the whole day is being played through. */
  get playingAll(): boolean {
    return this.queue.length > 0
  }

  /**
   * Whether the guests' notes wait: while the couple travel the room, when a note would have to keep
   * getting out of their way, and while the camera is out.
   */
  get holdsNotes(): boolean {
    const { moment, elapsed } = this
    return moment === 'march' || moment === 'dance' || (moment === 'photo' && elapsed > 3200)
  }

  play(cue: GuestbookCue, guests: Iterable<number>, random: () => number = Math.random): void {
    if (cue === 'lights') {
      this.evening = !this.evening
      return
    }
    // a newer server may know moments this screen does not
    if (cue !== 'stop' && !(MOMENTS as readonly string[]).includes(cue)) return
    this.queue = []
    if (cue === 'stop') this.moment = null
    else this.start(cue, guests, random)
  }

  /** The whole day, one moment after another. */
  playAll(guests: Iterable<number>): void {
    this.play(MOMENTS[0], guests)
    this.queue = MOMENTS.slice(1)
  }

  private start(moment: GuestbookMoment, guests: Iterable<number>, random: () => number): void {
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
        this.moment = null
        this.wait = GAP_MS
      }
    } else if (this.queue.length) {
      this.wait -= elapsedMs
      if (this.wait <= 0) this.start(this.queue.shift()!, guests, Math.random)
    }
    const dark = this.evening || this.moment === 'finale' ? 1 : 0
    const step = elapsedMs / DUSK_MS
    this.dusk =
      dark > this.dusk ? Math.min(dark, this.dusk + step) : Math.max(dark, this.dusk - step)
  }
}

/** Half the space between the couple as they stand. */
export const APART = 13
/** And as they kiss, close enough for their heads to meet. */
const KISSING = 8
/** And as they stand either side of the cake. */
const ROUND_CAKE = 21

/** Where things happen, in art pixels. */
export interface Marks {
  /** Between the couple's feet, as they stand in the rotunda. */
  home: Point
  cake: Point
  tower: Point
  /** The way in from the arch, the bride's and then the groom's. */
  paths: [Point[], Point[]]
  /** Where the way in goes round the fountain: between which heights, and how far out. */
  court: { top: number; bottom: number; wide: number }
}

export function marks(layout: WorldLayout): Marks {
  const u = pixel(layout)
  const house = toArt(pavilionBox(layout), u)
  const door = toArt(layout.entrance, u)
  const pool = poolArt(layout)
  const home = {
    x: Math.round(house.x + house.width / 2),
    y: Math.round(house.y + house.height),
  }
  const start = door.y + door.height - 1
  // round the fountain: below the basin, out beside it, and back above the top bowl
  const low = pool.cy + Math.round(pool.ry * 1.9)
  const high = pool.cy - Math.round(pool.rx * 1.1)
  const wide = Math.round(pool.rx * 1.45)
  const path = (side: number): Point[] => {
    const lane = home.x + side * APART
    const round = Array.from({ length: 9 }, (_, i) => {
      const angle = (i / 8) * Math.PI
      const across = Math.cos(angle)
      return {
        x: home.x + side * (APART + (wide - APART) * Math.sin(angle)),
        y: pool.cy + across * (across > 0 ? low - pool.cy : pool.cy - high),
      }
    })
    return [{ x: lane, y: start }, ...round, { x: lane, y: home.y }]
  }
  const court = { top: high, bottom: low, wide }
  return { home, ...banquetSpots(house), paths: [path(-1), path(1)], court }
}

/** The point a share `p` of the way along `path`, by distance walked. */
export function along(path: Point[], p: number): Point {
  const lengths = path.slice(1).map((to, i) => Math.hypot(to.x - path[i].x, to.y - path[i].y))
  let left = Math.max(0, Math.min(1, p)) * lengths.reduce((sum, length) => sum + length, 0)
  for (const [i, length] of lengths.entries()) {
    if (left > length && i < lengths.length - 1) {
      left -= length
      continue
    }
    const share = length ? Math.min(1, left / length) : 1
    const [from, to] = [path[i], path[i + 1]]
    return { x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share }
  }
  return path[0]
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

/** The walk in: a moment for the doors first, and an arrival to hold at the end. */
export const MARCH_FROM = 1200
export const MARCH_MS = MOMENT_MS.march - MARCH_FROM - 2400

function march(t: number, m: Marks): Couple {
  const p = (t - MARCH_FROM) / MARCH_MS
  const walking = p > 0 && p < 1
  const [bride, groom] = m.paths.map((path) => along(path, p))
  // side by side they hold hands; either side of the fountain they can't
  const arm = groom.x - bride.x <= APART * 2 + 4 ? 'reach' : 'rest'
  const pose: Pose = { ...STAND, arm, step: walking ? stride(t) : 0 }
  return {
    bride: { x: Math.round(bride.x), y: Math.round(bride.y), pose },
    groom: { x: Math.round(groom.x), y: Math.round(groom.y), pose },
  }
}

const CAKE_WALK = 2200

function cutCake(t: number, m: Marks): Couple {
  const there = ramp(t, 0, CAKE_WALK)
  const back = ramp(t, MOMENT_MS.cake - CAKE_WALK, CAKE_WALK)
  const p = there - back
  const walking = (there > 0 && there < 1) || (back > 0 && back < 1)
  const at = { x: mix(m.home.x, m.cake.x, p), y: mix(m.home.y, m.cake.y, p) }
  const gap = mix(APART, ROUND_CAKE, p)
  return pair(at, gap, walking ? { step: stride(t) } : { arm: p === 1 ? 'reach' : 'rest' })
}

/** When in the first dance the bride twirls. */
const TWIRL = { every: 4500, from: 3600 }

function dance(t: number, m: Marks, still: boolean): Couple {
  const close = ramp(t, 0, 1000) - ramp(t, MOMENT_MS.dance - 1000, 1000)
  const sway = still ? 0 : Math.round(Math.sin(t / 650) * 7 * close)
  const couple = pair({ x: m.home.x + sway, y: m.home.y }, mix(APART, 11, close), {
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
      return pair(m.home, mix(APART, 11, close), { arm: 'reach' })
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
      return still ? pair(m.cake, ROUND_CAKE, { arm: 'reach' }) : cutCake(t, m)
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
    default:
      return pair(m.home, APART)
  }
}

const areas = new WeakMap<Marks, Map<string, Area>>()

/**
 * Everywhere the couple will be while a moment plays, and straight above that, in art pixels. Notes
 * keep off all of it: following the couple about, they would hop with every step.
 */
export function coupleArea(moment: GuestbookMoment, m: Marks, still = false): Area {
  let known = areas.get(m)
  if (!known) areas.set(m, (known = new Map()))
  const key = `${moment} ${still}`
  let area = known.get(key)
  if (!area) {
    let left = Infinity
    let right = -Infinity
    let foot = 0
    for (let t = 0; t <= MOMENT_MS[moment]; t += 100) {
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
