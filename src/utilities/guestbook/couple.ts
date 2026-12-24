/**
 * Original pixel art: the bride and groom. They are drawn on the scenery's own pixel grid, larger and
 * in more detail than the guests, with the poses the day's moments need. The bride stands on the left.
 */
import { outlinePixels, type Pixels } from './sprite'

export const COUPLE_WIDTH = 30
export const COUPLE_HEIGHT = 46

export type Who = 'bride' | 'groom'

export interface Pose {
  /** Walking frames 1 and 2; 0 stands. */
  step: 0 | 1 | 2
  /** Heads together with eyes shut, for the kiss. */
  lean: boolean
  /** 'reach' takes the other's hand, 'raise' lifts the outer arm. */
  arm: 'rest' | 'reach' | 'raise'
  /** Whether the bride is holding her flowers. */
  bouquet: boolean
  /** Eyes shut for an instant. */
  blink?: boolean
}

export const STAND: Pose = { step: 0, lean: false, arm: 'rest', bouquet: true }

type Rect = [x: number, y: number, w: number, h: number]
type Pen = (color: string, ...rects: Rect[]) => void

/** Adds rectangles to `out`, moved `dx` across. */
const pen =
  (out: Pixels[], dx = 0): Pen =>
  (color, ...rects) => {
    for (const [x, y, w, h] of rects) out.push({ x: x + dx, y, w, h, color })
  }

const GOWN = { lit: '#fffdf6', plain: '#f4ebdd', shade: '#ddcdba', deep: '#b9a48f' }
const BRIDE = {
  skin: '#f5cbaa',
  skinShade: '#dca283',
  blush: '#f0989c',
  lips: '#c2455c',
  eye: '#3a2430',
  hair: '#4d3024',
  hairLit: '#805539',
  hairDeep: '#301d17',
  sash: '#e0b05c',
  gold: '#ffe08a',
  shoe: '#e6cf9f',
}
const VEIL = 'rgba(255, 251, 242, 0.5)'
const VEIL_EDGE = 'rgba(255, 255, 255, 0.85)'

/** The veil falls behind everything and, being sheer, has no outline. */
function veil(lean: boolean): Pixels[] {
  const out: Pixels[] = []
  for (let y = 5; y <= 32; y++) {
    const half = Math.round(7 + (y - 5) * 0.23)
    const dx = lean ? (y < 18 ? 2 : y < 25 ? 1 : 0) : 0
    const add = pen(out, dx)
    add(y >= 31 ? VEIL_EDGE : VEIL, [15 - half, y, half * 2, 1])
    add(VEIL_EDGE, [15 - half, y, 1, 1], [15 + half - 1, y, 1, 1])
  }
  return out
}

function skirt(add: Pen, step: 0 | 1 | 2): void {
  const sway = step === 1 ? 1 : step === 2 ? -1 : 0
  for (let y = 27; y <= 45; y++) {
    const half = Math.round(5 + 9 * ((y - 27) / 18) ** 0.75)
    const x = 15 - half + (y >= 37 ? sway : 0)
    const wide = half * 2
    const at = (share: number) => x + Math.round(half + half * share)
    if (y === 45) {
      // a scalloped lace hem
      for (let i = 0; i < wide; i += 3) add(GOWN.plain, [x + i, y, Math.min(2, wide - i), 1])
      continue
    }
    add(GOWN.plain, [x, y, wide, 1])
    add(GOWN.lit, [x + 1, y, Math.max(1, Math.round(half * 0.55)), 1])
    add(GOWN.shade, [at(0.48), y, x + wide - at(0.48), 1])
    if (y >= 31) {
      add(GOWN.shade, [at(-0.5), y, 1, 1], [at(-0.05), y, 1, 1])
      add(GOWN.deep, [at(0.4), y, 1, 1], [at(0.74), y, 1, 1])
    }
    if (y === 43 || y === 44) {
      for (let i = (y % 2) * 2; i < wide; i += 4) add(GOWN.deep, [x + i, y, 1, 1])
    }
  }
  if (step === 1) add(BRIDE.shoe, [11, 45, 3, 1])
  if (step === 2) add(BRIDE.shoe, [16, 45, 3, 1])
}

function bouquet(add: Pen): void {
  add('#33603f', [11, 24, 8, 4], [10, 25, 10, 2], [13, 28, 4, 1])
  add('#6f9a4f', [10, 24, 2, 1], [18, 27, 2, 1], [12, 28, 1, 1])
  const bloom = (x: number, y: number, plain: string, deep: string) => {
    add(plain, [x, y, 3, 3])
    add(deep, [x + 1, y + 1, 1, 1], [x, y + 2, 2, 1])
    add('#fff8ea', [x, y, 2, 1])
  }
  bloom(12, 22, '#f4a8b5', '#d26c87')
  bloom(16, 23, '#fff0d2', '#d9bd8c')
  bloom(14, 24, '#f7b9a0', '#d2805f')
  bloom(11, 25, '#fff0d2', '#d9bd8c')
  bloom(16, 26, '#f4a8b5', '#d26c87')
  add(BRIDE.sash, [14, 29, 1, 5], [16, 29, 1, 3])
}

function brideArms(add: Pen, pose: Pose): void {
  const holding = pose.bouquet && pose.arm === 'rest'
  // the outer arm, on the left, keeps the flowers while the other takes a hand
  if (pose.arm === 'raise') {
    add(BRIDE.skin, [8, 18, 2, 3], [7, 16, 2, 3], [6, 11, 2, 6], [6, 9, 2, 2])
    add(BRIDE.skinShade, [7, 11, 1, 6])
  } else if (pose.bouquet) {
    add(BRIDE.skin, [8, 19, 2, 5], [9, 23, 2, 2], [10, 24, 2, 2])
  } else {
    add(BRIDE.skin, [8, 19, 2, 5], [7, 23, 2, 6], [7, 29, 2, 2])
  }
  // the inner arm, on the partner's side
  if (pose.arm === 'reach') {
    add(BRIDE.skin, [20, 19, 2, 3], [21, 21, 2, 2], [22, 22, 2, 2], [23, 23, 2, 2], [24, 24, 3, 2])
    add(BRIDE.skinShade, [24, 26, 2, 1])
  } else if (holding) {
    add(BRIDE.skin, [20, 19, 2, 5], [19, 23, 2, 2], [18, 24, 2, 2])
  } else {
    add(BRIDE.skin, [20, 19, 2, 5], [21, 23, 2, 6], [21, 29, 2, 2])
  }
}

function bridePixels(pose: Pose): Pixels[] {
  const out: Pixels[] = []
  const body = pen(out)
  skirt(body, pose.step)

  // bodice with a sweetheart neckline
  body(BRIDE.skin, [10, 18, 10, 2])
  body(GOWN.plain, [10, 19, 4, 1], [16, 19, 4, 1], [10, 20, 10, 3], [11, 23, 8, 3])
  body(GOWN.lit, [11, 20, 2, 5])
  body(GOWN.shade, [17, 20, 2, 3], [17, 23, 2, 3])
  body(GOWN.deep, [13, 21, 1, 1], [16, 21, 1, 1], [14, 23, 1, 1])
  body(BRIDE.sash, [11, 26, 8, 1])

  brideArms(body, pose)
  if (pose.bouquet && pose.arm !== 'raise') bouquet(body)

  const head = pen(out, pose.lean ? 2 : 0)
  head(BRIDE.skin, [13, 16, 4, 2], [10, 7, 10, 8], [11, 15, 8, 1])
  head(BRIDE.skinShade, [19, 9, 1, 6], [13, 16, 4, 1])
  // hair swept up into a bun
  head(BRIDE.hair, [13, 1, 4, 1], [12, 2, 6, 3], [11, 4, 8, 2], [10, 5, 10, 2], [9, 6, 12, 2])
  head(BRIDE.hair, [9, 8, 1, 5], [20, 8, 1, 5], [10, 8, 4, 1], [10, 9, 2, 1], [19, 8, 1, 1])
  head(BRIDE.hairLit, [13, 2, 2, 1], [12, 3, 1, 1], [11, 6, 4, 1], [10, 7, 2, 1])
  head(BRIDE.hairDeep, [16, 3, 2, 2], [18, 7, 2, 1])
  // tiara
  head(BRIDE.gold, [12, 5, 1, 1], [14, 4, 2, 2], [17, 5, 1, 1], [13, 6, 1, 1], [16, 6, 1, 1])
  if (pose.lean || pose.blink) head(BRIDE.hairDeep, [11, 11, 3, 1], [16, 11, 3, 1])
  else {
    head(BRIDE.eye, [12, 10, 2, 2], [16, 10, 2, 2])
    head('#ffffff', [12, 10, 1, 1], [16, 10, 1, 1])
  }
  head(BRIDE.blush, [11, 12, 2, 1], [17, 12, 2, 1])
  head(BRIDE.lips, [14, 13, 2, 1])
  head(BRIDE.gold, [9, 13, 1, 1], [20, 13, 1, 1])
  return out
}

const SUIT = { lit: '#6473a6', plain: '#434d77', shade: '#31395c', deep: '#222845' }
const GROOM = {
  skin: '#e9b48b',
  skinShade: '#c58a66',
  eye: '#2b1d22',
  lips: '#a0524a',
  hair: '#2b2225',
  hairLit: '#5a4744',
  shirt: '#fbf8f0',
  shirtShade: '#d3cfc8',
  tie: '#a82d4b',
  tieLit: '#d65a74',
  shoe: '#191620',
  shine: '#817c95',
}

function legs(add: Pen, step: 0 | 1 | 2): void {
  for (const [i, x] of [10, 15].entries()) {
    const lift = step === i + 1 ? 2 : 0
    add(SUIT.plain, [x, 32, 5, 11 - lift])
    add(i ? SUIT.shade : SUIT.lit, [x + 1, 33, 1, 10 - lift])
    add(SUIT.deep, [i ? x : x + 4, 34, 1, 9 - lift])
    add(GROOM.shoe, [i ? x : x - 1, 43 - lift, 6, 3])
    add(GROOM.shine, [i ? x + 1 : x, 43 - lift, 2, 1])
  }
}

function groomArms(add: Pen, pose: Pose): void {
  const hang = (x: number, tone: string) => {
    add(tone, [x, 19, 3, 11])
    add(GROOM.shirt, [x, 29, 3, 1])
    add(GROOM.skin, [x, 30, 3, 2])
  }
  // the inner arm, on the partner's side
  if (pose.arm === 'reach') {
    add(SUIT.lit, [6, 19, 3, 3], [5, 21, 3, 2], [4, 22, 3, 2], [3, 23, 3, 2])
    add(GROOM.shirt, [3, 24, 2, 2])
    add(GROOM.skin, [1, 24, 2, 3])
  } else hang(6, SUIT.lit)
  // the outer arm, on the right
  if (pose.arm === 'raise') {
    add(SUIT.shade, [21, 18, 3, 3], [22, 14, 3, 5])
    add(GROOM.shirt, [22, 13, 3, 1])
    add(GROOM.skin, [22, 10, 3, 3])
  } else hang(21, SUIT.shade)
}

function groomPixels(pose: Pose): Pixels[] {
  const out: Pixels[] = []
  const body = pen(out)
  legs(body, pose.step)

  // jacket
  body(SUIT.plain, [10, 17, 10, 1], [9, 18, 12, 14])
  body(SUIT.lit, [9, 18, 2, 13])
  body(SUIT.shade, [18, 18, 3, 14])
  body(SUIT.deep, [9, 31, 12, 1])
  body(GROOM.shirt, [12, 17, 6, 3], [13, 20, 4, 2], [14, 22, 2, 3])
  body(GROOM.shirtShade, [16, 19, 1, 2], [15, 23, 1, 2])
  // lapels
  body(SUIT.deep, [11, 18, 1, 2], [12, 20, 1, 2], [13, 22, 1, 3], [14, 25, 1, 2])
  body(SUIT.deep, [18, 18, 1, 2], [17, 20, 1, 2], [16, 22, 1, 3], [15, 25, 1, 2])
  body(SUIT.lit, [10, 19, 1, 3], [11, 21, 1, 3])
  body(GROOM.tie, [12, 17, 2, 3], [16, 17, 2, 3], [14, 18, 2, 1])
  body(GROOM.tieLit, [12, 17, 2, 1], [16, 17, 2, 1])
  body('#d9b46a', [15, 27, 1, 1], [15, 29, 1, 1])
  // boutonniere
  body('#4f7a47', [19, 23, 1, 2], [20, 21, 1, 2])
  body('#f7b5bf', [18, 21, 2, 2])
  body('#fff0d2', [18, 21, 1, 1])
  groomArms(body, pose)

  const head = pen(out, pose.lean ? -2 : 0)
  head(GROOM.skin, [13, 16, 4, 1], [10, 6, 10, 9], [11, 15, 8, 1], [9, 10, 1, 3], [20, 10, 1, 3])
  head(GROOM.skinShade, [19, 9, 1, 6], [13, 16, 4, 1], [20, 11, 1, 1])
  // short hair with a side part and a little height at the front
  head(GROOM.hair, [12, 2, 7, 1], [10, 3, 10, 2], [9, 4, 12, 3], [9, 7, 2, 1], [18, 7, 3, 1])
  head(GROOM.hair, [9, 8, 1, 2], [20, 8, 1, 2], [11, 7, 3, 1])
  head(GROOM.hairLit, [13, 3, 4, 1], [11, 4, 3, 1], [10, 5, 2, 1])
  if (pose.lean || pose.blink) head(GROOM.hair, [11, 11, 3, 1], [16, 11, 3, 1])
  else {
    head(GROOM.hair, [12, 9, 2, 1], [16, 9, 2, 1])
    head(GROOM.eye, [12, 10, 2, 2], [16, 10, 2, 2])
    head('#ffffff', [12, 10, 1, 1], [16, 10, 1, 1])
  }
  head(GROOM.skinShade, [15, 12, 1, 1])
  head(GROOM.lips, [13, 14, 4, 1])
  head(GROOM.skin, [13, 14, 1, 1], [16, 14, 1, 1])
  head(GROOM.lips, [13, 13, 1, 1], [16, 13, 1, 1])
  return out
}

/** Everything to fill, back to front: the sheer veil, the outline, then the person. */
export function couplePixels(who: Who, pose: Pose): Pixels[] {
  const solid = who === 'bride' ? bridePixels(pose) : groomPixels(pose)
  const behind = who === 'bride' ? veil(pose.lean) : []
  return [...behind, ...outlinePixels(solid), ...solid]
}

const painted = new Map<string, HTMLCanvasElement>()

/** One art pixel per canvas pixel, with a margin of one for the outline. */
function lookOf(who: Who, pose: Pose): HTMLCanvasElement | null {
  const key = [who, pose.step, pose.lean, pose.arm, pose.bouquet, !!pose.blink].join('|')
  const known = painted.get(key)
  if (known) return known
  const canvas = document.createElement('canvas')
  canvas.width = COUPLE_WIDTH + 2
  canvas.height = COUPLE_HEIGHT + 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  for (const p of couplePixels(who, pose)) {
    ctx.fillStyle = p.color
    ctx.fillRect(p.x + 1, p.y + 1, p.w, p.h)
  }
  painted.set(key, canvas)
  return canvas
}

/**
 * Draws with feet at (`x`, `bottom`) in art pixels; `u` is screen pixels to an art pixel. `turned`
 * shows them the other way about, for a twirl.
 */
export function drawPartner(
  ctx: CanvasRenderingContext2D,
  who: Who,
  pose: Pose,
  x: number,
  bottom: number,
  u: number,
  turned = false,
): void {
  const look = lookOf(who, pose)
  if (!look) return
  const left = (Math.round(x) - COUPLE_WIDTH / 2 - 1) * u
  const top = (Math.round(bottom) - COUPLE_HEIGHT - 1) * u
  const width = look.width * u
  ctx.imageSmoothingEnabled = false
  if (!turned) {
    ctx.drawImage(look, left, top, width, look.height * u)
    return
  }
  ctx.save()
  ctx.translate(left + width, top)
  ctx.scale(-1, 1)
  ctx.drawImage(look, 0, 0, width, look.height * u)
  ctx.restore()
}
