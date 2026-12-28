/**
 * The end of the day: the couple see their guests off from the stage, and then take their leave, last.
 * Each guest sets out in their own time with whoever stands by them, cuts across to the carpet and
 * walks out through the arch between the ponds. All of it follows from where they stand and the
 * farewell's clock, so a screen, a phone and a replay agree, and cutting it short puts everyone back.
 * No DOM in here.
 */
import { noise } from './paint'
import { STROLL, type Point, type Way } from './world'

/** All the guests are out by now, however many there are. */
export const GUESTS_GONE_MS = 21_000
/** After a last wave to the room, the couple go down the carpet. */
export const COUPLE_WALK_FROM = GUESTS_GONE_MS + 1500
export const COUPLE_WALK_MS = 10_000
/** With less motion, how long anyone takes to fade from where they stand. */
export const FADE_MS = 700

/** When the couple wave: to the first to go, along the way, and to the room before they leave it. */
const WAVES: [from: number, to: number][] = [
  [2500, 4000],
  [9000, 10_500],
  [16_000, 17_500],
  [GUESTS_GONE_MS, COUPLE_WALK_FROM],
]
/** Whether their hands are up `t` ms in: with a dip now and then, unless less motion is asked for. */
export const coupleWaves = (t: number, still: boolean) =>
  WAVES.some(([from, to]) => t >= from && t < to) && (still || t % 700 < 500)

/** Nobody sets out before this. */
const LEAD_MS = 1500
/** A wave goodbye, from those who give one. */
const WAVE_MS = 900
/** Those standing in one patch of floor this big leave as a party, but not quite in step. */
const PARTY = { x: 0.08, y: 0.12 }
const STRAGGLE_MS = 700
/** How much brisker or slower than a stroll in anyone walks. */
const PACE = { from: 0.85, spread: 0.3 }
/** Out of sight below the foot of the screen, in floor fractions. */
const OUT = 1.3

export interface Leaving {
  /** Where they have got to, in floor fractions. */
  at: Point
  walking: boolean
  waving: boolean
  /** How much of the way out is behind them, 0 to 1. */
  done: number
  /** For a screen asking for less motion, on which they fade where they stand. */
  alpha: number
}

/** A steady share, 0 to 1, for a seed: the same on every screen. */
const share = (seed: number, salt: number) => noise(seed * 31 + salt, 1000) / 1000
const between = (a: Point, b: Point, p: number) => ({
  x: a.x + (b.x - a.x) * p,
  y: a.y + (b.y - a.y) * p,
})
const walkMs = (a: Point, b: Point) =>
  Math.max(Math.abs(b.x - a.x) / STROLL.x, Math.abs(b.y - a.y) / STROLL.y)

/** Where the guest who stood at `from` is, `t` ms into the farewell; 'gone' once they are out. */
export function departure(
  id: number,
  from: Point,
  t: number,
  way: Way,
  still: boolean,
): Leaving | 'gone' {
  const lane = way.from + (way.to - way.from) * (0.2 + 0.6 * share(id, 1))
  // across and down to the carpet, well short of the ponds; anyone lower is in the doorway already
  const clear = way.bank - 0.03
  const join = {
    x: lane,
    y: from.y < clear ? from.y + (clear - from.y) * (0.3 + 0.4 * share(id, 2)) : from.y,
  }
  const out = { x: lane, y: OUT }
  const pace = PACE.from + PACE.spread * share(id, 3)
  const first = walkMs(from, join) / pace
  const second = walkMs(join, out) / pace
  const party = Math.floor(from.x / PARTY.x) * 100 + Math.floor(from.y / PARTY.y)
  const latest = GUESTS_GONE_MS - first - second - STRAGGLE_MS
  const start =
    LEAD_MS + share(party, 4) * Math.max(0, latest - LEAD_MS) + share(id, 5) * STRAGGLE_MS
  const stood = { at: from, walking: false, waving: false, done: 0, alpha: 1 }

  const gone = t - start
  if (gone < 0) return { ...stood, waving: gone >= -WAVE_MS && share(id, 6) < 0.6 }
  if (still) return gone < FADE_MS ? { ...stood, alpha: 1 - gone / FADE_MS } : 'gone'
  if (gone >= first + second) return 'gone'
  const at =
    gone < first ? between(from, join, gone / first) : between(join, out, (gone - first) / second)
  return { at, walking: true, waving: false, done: gone / (first + second), alpha: 1 }
}
