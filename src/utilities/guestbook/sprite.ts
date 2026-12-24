/** Original pixel-art avatar drawn from rectangles on a 16×24 grid. */
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'

export const SPRITE_WIDTH = 16
export const SPRITE_HEIGHT = 24

export interface Pixels {
  x: number
  y: number
  w: number
  h: number
  color: string
}

const INK = '#1d1a22'
const WHITE = '#ffffff'
const OUTLINE = '#2b2130'
const BLUSH = '#e0636a'

/** `percent` < 0 darkens, > 0 lightens. */
export function shade(hex: string, percent: number): string {
  const to = percent < 0 ? 0 : 255
  const amount = Math.abs(percent) / 100
  return `#${[1, 3, 5]
    .map((i) => {
      const value = parseInt(hex.slice(i, i + 2), 16)
      return Math.round(value + (to - value) * amount)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')}`
}

type Rect = [x: number, y: number, w: number, h: number]

/** Part of the way from one colour to another. */
function blend(from: string, to: string, share: number): string {
  return `#${[1, 3, 5]
    .map((i) => {
      const a = parseInt(from.slice(i, i + 2), 16)
      const b = parseInt(to.slice(i, i + 2), 16)
      return Math.round(a + (b - a) * share)
        .toString(16)
        .padStart(2, '0')
    })
    .join('')}`
}

/** The one-pixel line round a sprite, so it stands clear of whatever is behind it. */
export function outlinePixels(pixels: Pixels[]): Pixels[] {
  const filled = new Set<string>()
  for (const p of pixels) {
    for (let x = p.x; x < p.x + p.w; x++) {
      for (let y = p.y; y < p.y + p.h; y++) filled.add(`${x},${y}`)
    }
  }
  const edge = new Map<string, Pixels>()
  for (const at of filled) {
    const [x, y] = at.split(',').map(Number)
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const key = `${x + dx},${y + dy}`
      if (!filled.has(key)) edge.set(key, { x: x + dx, y: y + dy, w: 1, h: 1, color: OUTLINE })
    }
  }
  return [...edge.values()]
}

export function avatarPixels(avatar: GuestbookAvatar, step: 0 | 1 = 0): Pixels[] {
  const out: Pixels[] = []
  const add = (color: string, ...rects: Rect[]) => {
    for (const [x, y, w, h] of rects) out.push({ x, y, w, h, color })
  }
  const { skinColor: skin, hairColor: hair, topColor: top, bottomColor: bottom } = avatar

  // hair that falls behind the head
  if (avatar.hair === 'long') add(shade(hair, -20), [3, 4, 10, 11])
  if (avatar.hair === 'bob') add(shade(hair, -20), [3, 4, 10, 7])
  if (avatar.hair === 'ponytail') add(shade(hair, -20), [12, 4, 2, 8], [13, 11, 1, 2])

  // legs: one foot lifts on the second step
  const lift = step === 1 ? 1 : 0
  add(skin, [5, 18, 2, 4 - lift], [9, 18, 2, 4])
  add(INK, [4, 22 - lift, 3, 1], [9, 22, 3, 1])
  if (avatar.bottom === 'trousers') add(bottom, [5, 17, 6, 2], [5, 19, 2, 3 - lift], [9, 19, 2, 3])
  if (avatar.bottom === 'shorts') add(bottom, [5, 17, 6, 2], [5, 19, 2, 1], [9, 19, 2, 1])
  if (avatar.bottom === 'skirt') add(bottom, [5, 17, 6, 1], [4, 18, 8, 2])

  // body and arms
  add(top, [4, 12, 8, 5], [3, 12, 1, 3], [12, 12, 1, 3])
  add(skin, [3, 15, 1, 2], [12, 15, 1, 2])
  switch (avatar.top) {
    case 'shirt':
      add(shade(top, 45), [6, 12, 4, 1])
      add(shade(top, -35), [7, 13, 1, 1], [7, 15, 1, 1])
      break
    case 'suit':
      add(WHITE, [7, 12, 2, 4])
      add(shade(top, -35), [6, 12, 1, 4], [9, 12, 1, 4])
      break
    case 'dress':
      add(top, [4, 17, 8, 2], [3, 19, 10, 1])
      add(shade(top, -30), [4, 16, 8, 1])
      break
    case 'hoodie':
      add(shade(top, -25), [5, 11, 6, 1], [5, 15, 6, 1])
      add(shade(top, 45), [7, 12, 1, 3], [9, 12, 1, 3])
      break
    default:
      add(skin, [3, 14, 1, 1], [12, 14, 1, 1])
      add(shade(top, 30), [6, 12, 4, 1])
  }
  // the side away from the sun
  add(shade(top, -16), [11, 13, 1, 4])

  // head
  add(skin, [5, 3, 6, 1], [4, 4, 8, 6], [5, 10, 6, 1], [7, 11, 2, 1])
  add(shade(skin, -10), [11, 5, 1, 4])
  add(INK, [6, 7, 1, 1], [9, 7, 1, 1])
  add(blend(skin, BLUSH, 0.45), [5, 8, 1, 1], [10, 8, 1, 1])
  add(shade(skin, -30), [7, 9, 2, 1])

  // hair on top
  switch (avatar.hair) {
    case 'short':
      add(hair, [5, 2, 6, 1], [4, 3, 8, 2], [4, 5, 1, 2], [11, 5, 1, 2])
      break
    case 'long':
    case 'bob':
      add(hair, [5, 2, 6, 1], [4, 3, 8, 2], [3, 4, 1, 4], [12, 4, 1, 4], [4, 5, 2, 1])
      break
    case 'bun':
      add(hair, [6, 0, 4, 2], [5, 2, 6, 1], [4, 3, 8, 2], [4, 5, 1, 2], [11, 5, 1, 2])
      break
    case 'ponytail':
      add(hair, [5, 2, 6, 1], [4, 3, 8, 2], [4, 5, 1, 1], [11, 4, 2, 2])
      break
    case 'curly':
      add(
        hair,
        [4, 1, 2, 2],
        [7, 1, 2, 2],
        [10, 1, 2, 2],
        [3, 3, 10, 2],
        [3, 5, 2, 3],
        [11, 5, 2, 3],
      )
      break
    case 'spiky':
      add(
        hair,
        [4, 1, 1, 2],
        [6, 0, 1, 3],
        [8, 1, 1, 2],
        [10, 0, 1, 3],
        [4, 3, 8, 2],
        [4, 5, 1, 1],
        [11, 5, 1, 1],
      )
      break
    case 'bald':
      break
  }
  // a shine on the hair
  if (avatar.hair !== 'bald') add(shade(hair, 28), [6, 3, 2, 1])

  switch (avatar.accessory) {
    case 'glasses':
      // pale lenses either side of each eye, on a thin lower rim
      add('#a9dcf2', [5, 7, 1, 1], [7, 7, 1, 1], [8, 7, 1, 1], [10, 7, 1, 1])
      add('#6b6b7a', [5, 8, 3, 1], [8, 8, 3, 1], [4, 7, 1, 1], [11, 7, 1, 1])
      break
    case 'cap':
      add(shade(top, -20), [4, 1, 8, 3], [3, 4, 10, 1])
      break
    case 'flower':
      add('#ff7aa2', [10, 2, 3, 1], [11, 1, 1, 3])
      add('#ffe27a', [11, 2, 1, 1])
      break
    case 'bowtie':
      add('#c0392b', [5, 12, 2, 2], [9, 12, 2, 2], [7, 12, 2, 1])
      break
  }
  return out
}

/** Each look is painted once, pixel for pixel with room for its outline, then blown up. */
const looks = new Map<string, HTMLCanvasElement>()

function lookOf(avatar: GuestbookAvatar, step: 0 | 1): HTMLCanvasElement | null {
  const { hair, top, bottom, accessory, skinColor, hairColor, topColor, bottomColor } = avatar
  const colours = [skinColor, hairColor, topColor, bottomColor]
  const key = [step, hair, top, bottom, accessory, ...colours].join('|')
  const known = looks.get(key)
  if (known) return known
  const canvas = document.createElement('canvas')
  canvas.width = SPRITE_WIDTH + 2
  canvas.height = SPRITE_HEIGHT + 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const pixels = avatarPixels(avatar, step)
  for (const p of [...outlinePixels(pixels), ...pixels]) {
    ctx.fillStyle = p.color
    ctx.fillRect(p.x + 1, p.y + 1, p.w, p.h)
  }
  if (looks.size >= 2000) looks.clear()
  looks.set(key, canvas)
  return canvas
}

/** Draws at integer scale with the sprite's feet at (`x`, `bottom`), centred horizontally. */
export function drawAvatar(
  ctx: CanvasRenderingContext2D,
  avatar: GuestbookAvatar,
  x: number,
  bottom: number,
  scale: number,
  step: 0 | 1 = 0,
): void {
  const look = lookOf(avatar, step)
  if (!look) return
  const left = Math.round(x - (SPRITE_WIDTH * scale) / 2)
  const top = Math.round(bottom - 23 * scale)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(look, left - scale, top - scale, look.width * scale, look.height * scale)
}
