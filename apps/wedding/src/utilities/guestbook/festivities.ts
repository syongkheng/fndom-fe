/**
 * Original pixel art for the day's moments: what the couple hold, what falls, rises and bursts, what
 * the guests raise and the headline over it all. Everything follows the moment's clock, so nothing is
 * kept between frames but the print of the group photo.
 */
import { MOMENT_MS } from '@/constants/Guestbook'
import { cakeArt, TOWER_RIM } from './banquet'
import { COUPLE_WIDTH, HAND as COUPLE_HAND, KNIFE_HAND } from './couple'
import { ribbon, sign, signWidth, STATIONERY, TITLE_FONT } from './lettering'
import {
  cakeAt,
  cutting,
  FLIGHT_MS,
  ramp,
  THROW_MS,
  type Couple,
  type Director,
  type Marks,
} from './moments'
import { noise } from './paint'
import { P } from './palette'
import { HAND, PERSON } from './sprite'
import { CARPET, type Area, type Point } from './world'

/** Paints one block on a pixel grid: the scenery's for the couple, the guests' own for theirs. */
export type Pen = (color: string, x: number, y: number, w?: number, h?: number) => void

export const pen =
  (ctx: CanvasRenderingContext2D, u: number): Pen =>
  (color, x, y, w = 1, h = 1) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x) * u, Math.round(y) * u, w * u, h * u)
  }

export interface Show {
  ctx: CanvasRenderingContext2D
  u: number
  size: { width: number; height: number }
  director: Director
  marks: Marks
  couple: Couple
  /** Where the sky ends, in art pixels. */
  ground: number
  /** Where the couple's feet are, in screen pixels: what is held up for all to see goes below it. */
  coupleFoot: number
  /** For people who asked for less motion. */
  still: boolean
  timeMs: number
}

const PETALS = ['#f8c5cc', '#fdf3df', '#ea9bab']
const CONFETTI = ['#ffd65a', '#ff8fab', '#8fd0ff', '#b8f08a', '#fff4d6', '#c9a0ff']
const BURSTS = ['#ffe08a', '#ff9db4', '#9fd8ff', '#c9ffb0', '#fff6e0']
const GLASS = '#eef8f3'
/** The same dark edge the people are drawn with. */
const EDGE = '#2b2130'

function heart(p: Pen, x: number, y: number, color: string = P.rose[2]): void {
  p(color, x - 2, y, 2)
  p(color, x + 1, y, 2)
  p(color, x - 3, y + 1, 7, 2)
  p(color, x - 2, y + 3, 5)
  p(color, x - 1, y + 4, 3)
  p(color, x, y + 5)
  p(P.rose[0], x - 2, y + 1)
}

function littleHeart(p: Pen, x: number, y: number, color: string = P.rose[2]): void {
  p(color, x - 2, y, 2)
  p(color, x + 1, y, 2)
  p(color, x - 2, y + 1, 5)
  p(color, x - 1, y + 2, 3)
  p(color, x, y + 3)
}

function sparkle(p: Pen, x: number, y: number, arm: number): void {
  p('#fff2b0', x, y - arm, 1, arm * 2 + 1)
  p('#fff2b0', x - arm, y, arm * 2 + 1)
  p('#ffffff', x, y)
}

/** A raised glass of champagne, its rim at `y`. */
function coupe(p: Pen, x: number, y: number): void {
  p(GLASS, x - 2, y, 5)
  p(GLASS, x - 2, y + 1)
  p(GLASS, x + 2, y + 1)
  p('#f9df8c', x - 1, y + 1, 3)
  p('#e2b85a', x - 1, y + 2, 3)
  p(GLASS, x, y + 3, 1, 2)
  p(GLASS, x - 1, y + 5, 3)
}

/** The bride's flowers on the wing, or held up by whoever caught them. */
function posy(p: Pen, x: number, y: number): void {
  p('#33603f', x - 4, y - 1, 9, 4)
  p('#6f9a4f', x - 5, y, 2)
  p('#6f9a4f', x + 4, y + 2, 2)
  for (const [dx, dy, color, deep] of [
    [-3, -3, '#f4a8b5', '#d26c87'],
    [1, -2, '#fff0d2', '#d9bd8c'],
    [-1, 0, '#f7b9a0', '#d2805f'],
  ] as const) {
    p(color, x + dx, y + dy, 3, 3)
    p(deep, x + dx + 1, y + dy + 1)
    p('#fff8ea', x + dx, y + dy, 2)
  }
  p(P.gold[1], x - 1, y + 3, 1, 4)
  p(P.gold[1], x + 1, y + 3, 1, 3)
}

/** The cake knife, its handle in the hand at (`x`, `y`) and its tip `lift` higher. */
function knife(p: Pen, { x, y }: Point, lift: number): void {
  const [handle, length] = [5, 19]
  const up = (i: number) => Math.round((lift * i) / length)
  for (let i = -1; i <= length; i++) p(EDGE, x + i, y - up(i) - 1, 1, 4)
  for (let i = 0; i < length; i++) {
    const [lit, shade] = i < handle ? P.gold : ['#f4f8fb', '#a9b7c3']
    p(lit, x + i, y - up(i))
    p(shade, x + i, y - up(i) + 1)
  }
  // a ribbon tied round the handle
  p(P.rose[1], x + 2, y - 2, 2, 2)
  p(P.rose[1], x + 3, y + 2, 1, 3)
}

const BAND = [
  '...#####...',
  '.#########.',
  '.##.....##.',
  '##.......##',
  '##.......##',
  '##.......##',
  '##.......##',
  '.##.....##.',
  '.#########.',
  '...#####...',
]

/** One gold ring, lit from the upper left, with a dark edge so it reads against anything. */
function band(p: Pen, left: number, top: number): void {
  const cells = BAND.flatMap((row, y) =>
    [...row].flatMap((cell, x) => (cell === '#' ? [[x, y] as const] : [])),
  )
  for (const [x, y] of cells) p(EDGE, left + x - 1, top + y - 1, 3, 3)
  for (const [x, y] of cells) {
    p(P.gold[x + y < 6 ? 0 : x + y > 12 ? 2 : 1], left + x, top + y)
  }
}

/** A soft round light of `radius`, stepped like the rest of the art. */
function halo(p: Pen, x: number, y: number, radius: number): void {
  for (const r of [radius, radius - 3, radius - 6]) {
    for (let dy = -r; dy <= r; dy++) {
      const half = Math.round(Math.sqrt(r * r - dy * dy))
      p('rgba(255, 238, 180, 0.2)', x - half, y + dy, half * 2 + 1)
    }
  }
}

/** Two gold bands linked, a stone on one. */
function bands(p: Pen, x: number, y: number): void {
  halo(p, x, y, 16)
  band(p, x - 10, y - 5)
  band(p, x - 1, y - 3)
  // the stone, set on the first ring
  p(EDGE, x - 7, y - 10, 5, 6)
  p('#bff3ff', x - 6, y - 9, 3, 2)
  p('#8fd8f0', x - 6, y - 7, 3)
  p('#8fd8f0', x - 5, y - 6)
  p('#ffffff', x - 6, y - 9)
}

/** Hearts that rise one after another from (`x`, `y`) and flicker out. */
function risingHearts(
  p: Pen,
  t: number,
  { x, y }: Point,
  count: number,
  every: number,
  spread: number,
): void {
  for (let i = 0; i < count; i++) {
    const age = t - i * every
    if (age < 0 || age > 2200) continue
    if (age > 1700 && Math.floor(age / 90) % 2) continue
    const across = spread ? noise(i, spread * 2 + 1) - spread : 0
    const at = x + across + Math.sin(age / 260 + i * 2) * 3
    const draw = i % 3 ? littleHeart : heart
    draw(p, at, y - age * 0.02, i % 2 ? P.rose[2] : P.rose[1])
  }
}

/** Scraps of paper (or petals) coming down through `area` from above it, from `t` = 0. */
function shower(
  p: Pen,
  t: number,
  area: Area,
  count: number,
  colors: readonly string[],
  speed: number,
): void {
  if (t < 0) return
  for (let i = 0; i < count; i++) {
    const fallen = t * (speed + noise(i, 30) / 2000) - noise(i + 7, Math.round(area.height))
    if (fallen < 0 || fallen > area.height) continue
    const x = area.x + noise(i + 13, Math.round(area.width)) + Math.sin(t / 500 + i) * 3
    const flat = Math.floor(t / 160 + i) % 2 === 0
    p(colors[i % colors.length], x, area.y + fallen, flat ? 2 : 1, flat ? 1 : 2)
  }
}

/** Rockets that climb and burst, one every 650 ms, in the sky. */
function fireworks(p: Pen, t: number, sky: Area): void {
  for (let k = Math.max(0, Math.floor((t - 2200) / 650)); k * 650 <= t; k++) {
    const age = t - k * 650
    if (age > 2200) continue
    const x = sky.x + (sky.width * (6 + noise(k * 7 + 1, 88))) / 100
    const y = sky.y + (sky.height * (14 + noise(k * 13 + 5, 50))) / 100
    const color = BURSTS[k % BURSTS.length]
    if (age < 500) {
      const from = sky.y + sky.height
      const at = from + (y - from) * (1 - (1 - age / 500) ** 2)
      p('#fff2c4', x, at, 1, 3)
      p(color, x, at + 4, 1, 3)
      continue
    }
    const share = (age - 500) / 1700
    const reach = sky.height * 0.36 * (1 - (1 - Math.min(1, share * 1.8)) ** 3)
    for (let i = 0; i < 28; i++) {
      // the embers twinkle out
      if (share > 0.6 && (i + Math.floor(age / 80)) % 2) continue
      const angle = (i / 28) * Math.PI * 2 + k
      const far = reach * (i % 2 ? 1 : 0.6)
      const big = share < 0.4 ? 2 : 1
      p(color, x + Math.cos(angle) * far, y + Math.sin(angle) * far + share ** 2 * 16, big, big)
    }
  }
}

/** Dims everything but a pool of light, soft at its edge. */
function spotlight(
  { ctx, size }: Show,
  x: number,
  y: number,
  rx: number,
  ry: number,
  strength: number,
): void {
  if (strength <= 0) return
  const squash = ry / rx
  const far = size.width + size.height / squash
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(1, squash)
  const light = ctx.createRadialGradient(0, 0, rx * 0.8, 0, 0, rx * 1.6)
  light.addColorStop(0, 'rgba(10, 12, 40, 0)')
  light.addColorStop(1, `rgba(10, 12, 40, ${strength})`)
  ctx.fillStyle = light
  ctx.fillRect(-far, -far, far * 2, far * 2)
  ctx.restore()
}

/** The hand each of them raises, on their outer side. */
const raisedHands = ({ bride, groom }: Couple): [Point, Point] => [
  { x: bride.x - COUPLE_HAND.x, y: bride.y + COUPLE_HAND.y },
  { x: groom.x + COUPLE_HAND.x - 1, y: groom.y + COUPLE_HAND.y },
]

/** What the couple hold, drawn with them so that whoever stands in front still hides it. */
export function drawProps({ ctx, u, director, couple }: Show): void {
  const p = pen(ctx, u)
  const { moment, elapsed: t } = director
  const hands = raisedHands(couple)
  if (moment === 'toast' && couple.bride.pose.arm === 'raise') {
    for (const { x, y } of hands) coupe(p, x, y - 4)
  } else if (
    (moment === 'bouquet' && t > 900 && t < THROW_MS) ||
    (moment === 'farewell' && couple.bride.pose.arm === 'wave')
  ) {
    // she waves with her flowers in her hand
    posy(p, hands[0].x, hands[0].y - 5)
  }
}

/** The cake, wherever it has been wheeled to, and the knife going into it. */
export function drawCake({ ctx, u, director, marks, couple, still }: Show): void {
  const cake = cakeArt()
  if (!cake) return
  const { x, y } = cakeAt(director, marks, still)
  const { image } = cake
  ctx.drawImage(image, (x - cake.x) * u, (y - cake.y) * u, image.width * u, image.height * u)
  const { moment, elapsed: t } = director
  if (moment !== 'cake' || !cutting(t)) return
  // three cuts, each coming down through the tiers
  const cut = !still && t > 2600 && t < 7400 ? Math.abs(Math.sin(((t - 2600) / 1600) * Math.PI)) : 0
  const { groom } = couple
  const hand = { x: groom.x + KNIFE_HAND.x, y: groom.y + KNIFE_HAND.y }
  knife(pen(ctx, u), hand, Math.round((1 - cut) * 10))
}

/** Petals left on the carpet behind them, and more coming down round the couple. */
function marchPetals(p: Pen, t: number, { marks: { home, door }, couple }: Show): void {
  for (let y = door.y, i = 0; y > couple.bride.y + 5; y -= 2, i++) {
    const across = noise(i, CARPET * 2 - 16) - CARPET + 8
    p(PETALS[i % PETALS.length], home.x + across, y + noise(i + 500, 5) - 2, 2)
  }
  const x = (couple.bride.x + couple.groom.x) / 2
  const above = { x: x - 44, y: couple.bride.y - 92, width: 88, height: 90 }
  shower(p, t, above, 36, PETALS, 0.022)
}

function toastPour(p: Pen, t: number, { tower }: Marks): void {
  // the rim of the glass on top
  const rim = tower.y - TOWER_RIM
  if (t > 300 && t < 4200) {
    const mouth = { x: tower.x + 5, y: rim - 9 }
    for (let i = 0; i < 9; i++) {
      const neck = i < 3
      const color = neck ? (i ? '#2f5b45' : P.gold[1]) : '#2f5b45'
      p(color, mouth.x + i, mouth.y - i - (neck ? 1 : 3), neck ? 2 : 4, neck ? 2 : 4)
    }
    for (let i = 0; i < 10; i++) {
      const share = i / 10
      p('#f9df8c', mouth.x - share * 5, mouth.y + share * share * 9, 1, 2)
    }
    if (Math.floor(t / 90) % 2) p('#fff7d4', tower.x - 2, rim - 1, 4)
  }
  for (let i = 0; i < 18; i++) {
    const rise = (t * 0.016 + noise(i, 60)) % 60
    p(i % 3 ? '#fff0b8' : '#ffffff', tower.x - 16 + noise(i + 5, 33), tower.y - 18 - rise)
  }
}

function dance(show: Show, p: Pen, t: number, mid: Point): void {
  const { u, still } = show
  const dim = ramp(t, 0, 900) - ramp(t, MOMENT_MS.dance - 900, 900)
  spotlight(show, mid.x * u, (mid.y - 22) * u, 60 * u, 42 * u, 0.6 * dim)
  if (still) return
  for (let i = Math.max(0, Math.floor((t - 2600) / 450)); i * 450 < t; i++) {
    const age = t - i * 450
    if (age < 0 || age > 2600) continue
    const side = i % 2 ? 1 : -1
    const x = mid.x + side * (34 + age * 0.006 + Math.sin(age / 220 + i) * 4)
    const y = mid.y - 22 - age * 0.018
    const color = CONFETTI[i % CONFETTI.length]
    p(color, x + 1, y, 1, 6)
    p(color, x - 1, y + 5, 2, 2)
    p(color, x + 2, y, 2)
    p(color, x + 3, y + 1, 1, 2)
  }
}

function toss(show: Show, p: Pen, t: number, catcher: Point | null): void {
  const { couple, still } = show
  if (!catcher) return
  const share = (t - THROW_MS) / FLIGHT_MS
  if (share >= 0 && share < 1 && !still) {
    const hand = raisedHands(couple)[0]
    const from = { x: hand.x, y: hand.y - 5 }
    const at = (s: number) => ({
      x: from.x + (catcher.x - from.x) * s,
      y: from.y + (catcher.y - from.y) * s - Math.sin(s * Math.PI) * 70,
    })
    for (const [i, behind] of [0.06, 0.12, 0.18].entries()) {
      if (share < behind) continue
      const trail = at(share - behind)
      sparkle(p, trail.x, trail.y, 3 - i)
    }
    // bigger at the top of its flight, as if it passed close by
    const now = at(share)
    const big = 1 + Math.sin(share * Math.PI) * 1.3
    const { ctx, u } = show
    halo(p, Math.round(now.x), Math.round(now.y), 9 + Math.round(big * 3))
    ctx.save()
    ctx.translate(now.x * u, now.y * u)
    ctx.scale(big, big)
    posy(p, Math.floor(t / 110) % 2, 0)
    ctx.restore()
  }
  const landed = t - THROW_MS - FLIGHT_MS
  // the room's light finds whoever caught it
  const found = ramp(t, THROW_MS + FLIGHT_MS, 500) - ramp(t, MOMENT_MS.bouquet - 600, 600)
  const { u } = show
  spotlight(show, catcher.x * u, (catcher.y + 12) * u, 34 * u, 34 * u, 0.5 * found)
  if (landed >= 0 && landed < 900 && !still) {
    const reach = 4 + landed * 0.02
    for (let i = 0; i < 8; i++) {
      const angle = (i / 8) * Math.PI * 2
      sparkle(p, catcher.x + Math.cos(angle) * reach, catcher.y + Math.sin(angle) * reach, 2)
    }
  }
}

/** What falls, rises and bursts, over the whole scene. `catcher` is the caught flowers' landing. */
export function drawEffects(show: Show, catcher: Point | null): void {
  const { ctx, u, size, director, marks, couple, still, timeMs, ground } = show
  const p = pen(ctx, u)
  const { moment, elapsed: t } = director
  const { bride, groom } = couple
  const mid = { x: (bride.x + groom.x) / 2, y: (bride.y + groom.y) / 2 }
  const over = (up: number) => ({ x: mid.x, y: mid.y - up })
  const around = { x: mid.x - 60, y: mid.y - 110, width: 120, height: 110 }

  switch (moment) {
    case null:
      // now and then, a little heart between them
      if (!still && director.stage === 'here') {
        risingHearts(p, timeMs % 9000, over(48), 1, 0, 0)
      }
      break
    case 'march':
      if (!still) marchPetals(p, t, show)
      break
    case 'rings':
      if (t > 1100 && t < 6800) {
        const float = still ? 0 : Math.round(Math.sin(t / 400) * 2)
        // over their heads, or as high as a short screen has room for
        const high = Math.max(14, mid.y - 64)
        bands(p, mid.x, high + float)
        for (let i = 0; i < 4 && !still; i++) {
          const angle = t / 600 + (i * Math.PI) / 2
          const at = { x: mid.x + Math.cos(angle) * 19, y: high + Math.sin(angle) * 12 }
          sparkle(p, at.x, at.y, 2 + (Math.floor(t / 180 + i) % 2))
        }
      }
      if (!still) risingHearts(p, t - 6800, over(52), 6, 220, 14)
      break
    case 'kiss':
      if (still) {
        if (t > 1100) heart(p, mid.x, mid.y - 60)
        break
      }
      risingHearts(p, t - 1200, over(48), 14, 220, 18)
      shower(p, t - 1500, around, 60, CONFETTI, 0.028)
      break
    case 'toast':
      toastPour(p, t, marks)
      for (const at of [1500, 4000, 6500]) {
        if (still || t < at || t > at + 600) continue
        for (const { x, y } of raisedHands(couple)) sparkle(p, x, y - 8, 3)
      }
      break
    case 'cake':
      if (still) break
      if (t > 2600 && t < 7400 && Math.floor(t / 140) % 3 === 0) {
        const seed = Math.floor(t / 420)
        const { x, y } = cakeAt(director, marks)
        sparkle(p, x + noise(seed, 27) - 13, y - 36 + noise(seed + 1, 18), 2)
      }
      risingHearts(p, t - 7400, over(48), 7, 200, 14)
      break
    case 'dance':
      dance(show, p, t, mid)
      break
    case 'bouquet':
      toss(show, p, t, catcher)
      break
    case 'finale': {
      if (still) break
      const width = size.width / u
      fireworks(p, t - 800, { x: 0, y: 0, width, height: ground * 0.85 })
      const screen = { x: 0, y: 0, width, height: size.height / u }
      shower(p, t - 1800, screen, Math.round((width * screen.height) / 700), CONFETTI, 0.04)
      if (t > 10_000 && t < 14_000) risingHearts(p, t - 10_000, over(48), 14, 220, 18)
      break
    }
  }
}

export interface Cheer {
  /** How far off the ground, in the guest's own pixels. */
  lift: number
  raise: 'glass' | 'sparkler' | 'flowers' | null
  /** Both arms in the air. */
  arms: boolean
  heart: boolean
}

const CALM: Cheer = { lift: 0, raise: null, arms: false, heart: false }

/** What one guest does about the moment. */
export function cheerOf(
  { moment, elapsed: t, catcher }: Director,
  id: number,
  still: boolean,
): Cheer {
  if (!moment) return CALM
  const some = (share: number) => noise(id, share) === 0
  const hop = (period: number, high: number) =>
    still ? 0 : Math.max(0, Math.sin((t / period + noise(id, 100) / 100) * Math.PI * 2)) * high
  switch (moment) {
    case 'march':
      return {
        ...CALM,
        lift: some(3) ? hop(700, 2) : 0,
        arms: some(3) && Math.floor(t / 1800 + id) % 3 === 0,
        heart: some(4) && Math.floor(t / 1400 + id) % 3 === 0,
      }
    case 'kiss':
      return {
        ...CALM,
        lift: some(2) ? hop(600, 3) : 0,
        arms: some(2) && t > 1200,
        heart: some(3) && t > 1400,
      }
    case 'toast': {
      const up = t > 700 && t < MOMENT_MS.toast - 600
      const cheering = [1500, 4000, 6500].some((at) => t > at && t < at + 1200)
      return { ...CALM, lift: cheering ? hop(420, 3) : 0, raise: up ? 'glass' : null }
    }
    case 'dance':
      return { ...CALM, lift: hop(1300, 1) }
    case 'bouquet': {
      const landed = t >= THROW_MS + FLIGHT_MS
      if (id === catcher && landed)
        return { ...CALM, lift: hop(500, 4), raise: 'flowers', arms: true }
      // everyone wants to catch it, whoever does
      return { ...CALM, arms: catcher !== null && !landed && t > 900 && some(2) }
    }
    case 'photo': {
      const posing = t > 1200 && t < 4800
      return { ...CALM, lift: posing && t < 4200 ? hop(500, 2) : 0, arms: posing && some(3) }
    }
    case 'finale':
      return { ...CALM, lift: some(2) ? hop(520, 4) : 0, raise: t > 1500 ? 'sparkler' : null }
    default:
      return CALM
  }
}

/** Drawn on the guest's own pixel grid: `x` their middle and `foot` where their feet are. */
export function drawCheer(
  p: Pen,
  cheer: Cheer,
  x: number,
  foot: number,
  timeMs: number,
  id: number,
): void {
  const head = foot - PERSON.tall
  if (cheer.raise === 'glass') coupe(p, x + HAND.x, foot + HAND.y - 4)
  else if (cheer.raise === 'sparkler') p('#8d8a84', x + HAND.x, foot + HAND.y - 5, 1, 6)
  else if (cheer.raise === 'flowers') posy(p, x, head - 5)
  if (cheer.heart) littleHeart(p, x, head - 6 - (Math.floor(timeMs / 300 + id) % 2))
}

/** A sparkler's burning end is this many guest pixels across. */
const SPARK = 13
let burning: (HTMLCanvasElement | null)[] | null = null

/** A few frames of it, painted once and stamped for every guest holding one. */
function sparkFrames() {
  burning ??= Array.from({ length: 8 }, (_, frame) => {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = SPARK
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    const p = pen(ctx, 1)
    halo(p, 6, 6, 6)
    for (let i = 0; i < 7; i++) {
      const angle = (noise(frame * 97 + i * 7, 360) * Math.PI) / 180
      const far = 2 + noise(frame * 97 + i * 13 + 5, 4)
      p(i % 3 ? '#ffd35c' : '#fff6cf', 6 + Math.cos(angle) * far, 6 + Math.sin(angle) * far)
    }
    sparkle(p, 6, 6, 1)
    return canvas
  })
  return burning
}

/** The end of a guest's sparkler: drawn after the night has fallen, so it shines in it. */
export function drawSpark(
  ctx: CanvasRenderingContext2D,
  scale: number,
  x: number,
  foot: number,
  timeMs: number,
  id: number,
): void {
  const frames = sparkFrames()
  const frame = frames[(Math.floor(timeMs / 80) + id) % frames.length]
  if (!frame) return
  // its middle is at the tip of the stick
  const left = (Math.round(x) + HAND.x - 6) * scale
  const top = (Math.round(foot) + HAND.y - 12) * scale
  ctx.drawImage(frame, left, top, SPARK * scale, SPARK * scale)
}

/** The headlines of each moment: when each shows and what it says. */
function headline(
  { director }: Show,
  say: Say,
  catcherName: string | null,
): { from: number; to: number; text: string } | undefined {
  const { moment, elapsed: t, stage } = director
  if (!moment) {
    // the day is over: the thanks stay up
    return stage === 'gone' ? { from: -Infinity, to: Infinity, text: say('finale') } : undefined
  }
  const end = MOMENT_MS[moment]
  const lines: [number, number, () => string][] = []
  if (moment === 'march') lines.push([300, 4800, () => say('march')])
  if (moment === 'rings') lines.push([400, 4600, () => say('rings')])
  if (moment === 'toast') {
    for (const [from, to] of [
      [1500, 3400],
      [4000, 5900],
      [6500, 9200],
    ]) {
      lines.push([from, to, () => say('toast')])
    }
  }
  if (moment === 'cake') lines.push([200, 4200, () => say('cake')])
  if (moment === 'dance') lines.push([300, 4200, () => say('dance')])
  if (moment === 'bouquet') {
    // nothing is in the way while the flowers are in the air
    lines.push([200, THROW_MS + 200, () => say('bouquet')])
    const landed = THROW_MS + FLIGHT_MS
    if (catcherName) lines.push([landed, end - 200, () => say('caught', { name: catcherName })])
  }
  if (moment === 'photo') {
    // said as the countdown ends, and gone before the print is held up
    lines.push([0, 1200, () => say('smile')], [FLASH_AT - 600, PRINT_AT, () => say('cheese')])
  }
  if (moment === 'finale') lines.push([2500, end - 800, () => say('finale')])
  if (moment === 'farewell') lines.push([2500, end, () => say('finale')])
  const line = lines.find(([from, to]) => t >= from && t < to)
  return line && { from: line[0], to: line[1], text: line[2]() }
}

/**
 * The group photo's print, kept from the flash until the moment ends. It is one director's: a replay
 * taken back has a new one, which counts from the start again.
 */
let print: { of: Director; serial: number; image: HTMLCanvasElement } | null = null
const printed = (director: Director) => print?.of === director && print.serial === director.serial
const FLASH_AT = 4200
const PRINT_AT = FLASH_AT + 600

/** The middle of the room, as the camera takes it. */
const framed = ({ width, height }: Show['size']) => ({
  x: width * 0.17,
  y: 0,
  width: width * 0.66,
  height: height * 0.66,
})

function takePrint({ ctx, size, director }: Show): void {
  const ratio = ctx.canvas.width / size.width
  const from = framed(size)
  const image = document.createElement('canvas')
  image.width = Math.round(size.width * 0.5 * ratio)
  image.height = Math.round((image.width * from.height) / from.width)
  image
    .getContext('2d')
    ?.drawImage(
      ctx.canvas,
      from.x * ratio,
      from.y * ratio,
      from.width * ratio,
      from.height * ratio,
      0,
      0,
      image.width,
      image.height,
    )
  print = { of: director, serial: director.serial, image }
}

function showPrint({ ctx, size, director, coupleFoot, still }: Show, title: string): void {
  if (!print || !printed(director)) return
  const t = director.elapsed
  const shown = still ? Number(t >= PRINT_AT) : ramp(t, PRINT_AT, 450)
  const gone = ramp(t, MOMENT_MS.photo - 500, 500)
  if (shown <= 0) return
  // the shape it was taken in, which a resized window no longer has
  const shape = print.image.height / print.image.width
  // it fits below the couple with its border, caption and tilt, so it never covers them
  const room = size.height - coupleFoot
  const width = Math.min(size.width * 0.5, (room * 0.94) / (shape + 0.17))
  const height = width * shape
  const edge = Math.max(8, width * 0.022)
  const caption = Math.max(24, width * 0.085)
  ctx.save()
  ctx.globalAlpha = 1 - gone
  ctx.translate(size.width / 2, coupleFoot + room / 2)
  ctx.rotate(-0.035)
  ctx.scale(0.8 + 0.2 * shown, 0.8 + 0.2 * shown)
  const left = -width / 2 - edge
  const top = -height / 2 - edge - caption / 2
  ctx.fillStyle = STATIONERY.shadow
  ctx.fillRect(left + 10, top + 14, width + edge * 2, height + edge * 2 + caption)
  ctx.fillStyle = '#fffaf0'
  ctx.fillRect(left, top, width + edge * 2, height + edge * 2 + caption)
  ctx.imageSmoothingEnabled = true
  ctx.drawImage(print.image, left + edge, top + edge, width, height)
  ctx.imageSmoothingEnabled = false
  ctx.fillStyle = STATIONERY.script
  ctx.font = `700 ${Math.round(caption * 0.52)}px ${TITLE_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(title, 0, top + edge + height + (caption + edge) / 2, width)
  ctx.restore()
}

export type Say = (key: string, params?: Record<string, string>) => string

export interface Words {
  say: Say
  title: string
  /** Who caught the flowers, if they are still here. */
  catcherName: string | null
}

/** The type size of what is counted down and held up. */
const bigType = ({ width, height }: Show['size']) =>
  Math.round(Math.max(20, Math.min(height * 0.048, width * 0.05)))

export const vowSize = (size: Show['size']) => Math.round(bigType(size) * 0.62)

/**
 * The middle of a partner's "I do!", `width` screen pixels wide: out to their side and level with
 * their body, so it is over neither their faces nor the ribbon.
 */
export const vowAt = (partner: Point, side: -1 | 1, u: number, width: number): Point => ({
  x: (partner.x + side * (COUPLE_WIDTH / 2 + 2)) * u + (side * width) / 2,
  y: (partner.y - 22) * u,
})

/**
 * The group photo's flash and print, the countdown, the ribbon and the vows. There is one ribbon, at
 * `at`: it says the moment's headline, and the couple's names when there is none.
 */
export function drawHeadline(show: Show, words: Words, at: { y: number; size: number }): void {
  const { ctx, u, size, director, couple, still } = show
  const { moment, elapsed: t } = director
  if (!moment) print = null
  const big = bigType(size)
  const pop = (x: number, y: number, since: number, draw: () => void) => {
    const share = still ? 1 : ramp(since, 0, 260)
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(0.7 + 0.3 * share, 0.7 + 0.3 * share)
    draw()
    ctx.restore()
  }

  if (moment === 'photo') {
    // taken before anything of the headline is on the screen
    if (t >= FLASH_AT && !printed(director)) takePrint(show)
    if (!still && t >= FLASH_AT && t < FLASH_AT + 600) {
      ctx.fillStyle = `rgba(255, 253, 244, ${0.95 * (1 - (t - FLASH_AT) / 600)})`
      ctx.fillRect(0, 0, size.width, size.height)
    }
    showPrint(show, words.title)
    if (t >= 1200 && t < FLASH_AT) {
      const left = 3 - Math.floor((t - 1200) / 1000)
      pop(size.width / 2, size.height * 0.52, (t - 1200) % 1000, () => {
        ctx.fillStyle = STATIONERY.gilt
        ctx.beginPath()
        ctx.arc(0, 0, big * 1.5, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = STATIONERY.paper
        ctx.beginPath()
        ctx.arc(0, 0, big * 1.35, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = STATIONERY.script
        ctx.font = `700 ${big * 2}px ${TITLE_FONT}`
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        ctx.fillText(String(left), 0, big * 0.1)
      })
    }
  }

  // drawn after the print is taken, so it is never in the picture
  const line = headline(show, words.say, words.catcherName)
  // with its tails it takes at most 0.7 of the screen, clear of the pills in the top corners
  const widest = size.width * 0.7 - at.size * 3.6
  const draw = () => ribbon(ctx, line?.text ?? words.title, 0, 0, at.size, widest)
  // a headline pops in; the names are simply there again
  pop(size.width / 2, at.y, line ? t - line.from : Infinity, draw)

  if (moment === 'rings') {
    const small = vowSize(size)
    const lines = [words.say('iDo')]
    const widest = size.width * 0.3
    const width = signWidth(ctx, lines, small, widest)
    for (const [partner, side, from] of [
      [couple.bride, -1, 5000],
      [couple.groom, 1, 6300],
    ] as const) {
      if (t < from || t > MOMENT_MS.rings - 700) continue
      const { x, y } = vowAt(partner, side, u, width)
      pop(x, y, t - from, () => sign(ctx, lines, 0, 0, small, widest))
    }
  }
}
