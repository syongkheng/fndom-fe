/**
 * Original pixel art: the guests. Big heads, big eyes and a smile, so that a face reads from across a
 * room. Each part is a picture in letters, one per pixel, coloured by the look the guest picked.
 */
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'

export const SPRITE_WIDTH = 30
export const SPRITE_HEIGHT = 31
/** Room either side of a person for an arm held out; the pictures below are drawn without it. */
const REACH = 3

/** How much of the grid a person fills: half their width and their height, without a bun or a wave. */
export const PERSON = { half: 9, tall: 29 }

/** The top of a raised hand, in sprite pixels from between the feet. */
export const HAND = { x: 12, y: -22 }

export interface Pixels {
  x: number
  y: number
  w: number
  h: number
  color: string
}

/** What someone is doing; at rest, all of it is left out. */
export interface Stance {
  /** Which foot is off the ground: 1 their right, 2 their left. */
  step?: 0 | 1 | 2
  /** One arm up, waving between 1 and 2, or both of them up. */
  arms?: 'wave1' | 'wave2' | 'cheer'
  blink?: boolean
}

const OUTLINE = '#33232f'
const WHITE = '#ffffff'
const EYE = '#2a1a24'
const BLUSH = '#f0606c'
const SHOE = '#5b4048'

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
const toHex = (values: number[]) =>
  `#${values.map((value) => Math.round(value).toString(16).padStart(2, '0')).join('')}`

/** Part of the way from one colour to another. */
export function blend(from: string, to: string, share: number): string {
  const end = channels(to)
  return toHex(channels(from).map((value, i) => value + (end[i] - value) * share))
}

/** `percent` < 0 darkens, > 0 lightens. */
export const shade = (hex: string, percent: number): string =>
  blend(hex, percent < 0 ? '#000000' : '#ffffff', Math.abs(percent) / 100)

/**
 * A picture in letters, its first row at `y`: each letter is painted in its colour, and one without a
 * colour is left clear.
 */
export function picture(
  y: number,
  rows: readonly string[],
  colours: Record<string, string>,
  x = 0,
): Pixels[] {
  const out: Pixels[] = []
  rows.forEach((row, down) => {
    for (let from = 0; from < row.length; ) {
      let to = from + 1
      while (row[to] === row[from]) to++
      const color = colours[row[from]]
      if (color) out.push({ x: x + from, y: y + down, w: to - from, h: 1, color })
      from = to
    }
  })
  return out
}

/** The one-pixel line round a sprite, so it stands clear of whatever is behind it. */
export function outlinePixels(pixels: Pixels[], color = OUTLINE): Pixels[] {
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
      if (!filled.has(key)) edge.set(key, { x: x + dx, y: y + dy, w: 1, h: 1, color })
    }
  }
  return [...edge.values()]
}

// ─── The head: s skin, d its shaded side ───────────────────────

const HEAD = [
  '.......ssssssssss.......',
  '.....ssssssssssssss.....',
  '....ssssssssssssssss....',
  '....sssssssssssssssd....',
  '....sssssssssssssssd....',
  '....sssssssssssssssd....',
  '...sssssssssssssssssd...',
  '...sssssssssssssssssd...',
  '....sssssssssssssssd....',
  '....sssssssssssssssd....',
  '....ssssssssssssssdd....',
  '.....sssssssssssddd.....',
  '.......sssssssddd.......',
  '..........dddd..........',
]

// ─── Hair: h hair, l where it shines, d its shaded side, r a ribbon ─

/** What hangs behind the head and shoulders. */
const HAIR_BEHIND: Partial<Record<GuestbookAvatar['hair'], readonly string[]>> = {
  long: [
    ...Array<string>(13).fill('..dddddddddddddddddddd..'),
    '..dddddddddddddddddddd..',
    '...ddddd........ddddd...',
  ],
  bob: Array<string>(9).fill('..dddddddddddddddddddd..'),
  ponytail: [
    '...................hhh..',
    '..................rhhhh.',
    '..................rrhhhh',
    '....................hhhd',
    '....................hhhd',
    '....................hhhd',
    '....................hhhd',
    '.....................hhd',
    '.....................hhd',
    '.....................hd.',
    '......................d.',
  ],
}
/** The row each of those starts on. */
const BEHIND_FROM = { long: 7, bob: 7, ponytail: 2 }

const HAIR: Record<GuestbookAvatar['hair'], readonly string[]> = {
  short: [
    '',
    '',
    '........hhhhhhhh........',
    '......hhhhhhhhhhhh......',
    '.....hhllllhhhhhhhh.....',
    '....hhllhhhhhhhhhhhh....',
    '...hhhhhhhhhhhhhhhhhd...',
    '...hhhhhhhhhhhhhhhhhd...',
    '...hhhhhhhhh....hhhdd...',
    '...hhhh...........hdd...',
    '...hh...............d...',
  ],
  spiky: [
    '.........h.....h........',
    '....h...hh....hh...h....',
    '....hh..hhh..hhh..hh....',
    '....hhhhhhhhhhhhhhhh....',
    '....hhllhhhhhhhhhhhh....',
    '...hhllhhhhhhhhhhhhhd...',
    '...hhhhhhhhhhhhhhhhhd...',
    '...hhhhhhhhhhhhhhhhhd...',
    '...hhh.hhh.hhh.hhh.dd...',
    '...hh...h...h...h...d...',
    '...h................d...',
  ],
  bun: [
    '.........hhhhhh.........',
    '........hllhhhhd........',
    '........hlhhhhhd........',
    '.......hhhhhhhhhh.......',
    '.....hhhllhhhhhhhhh.....',
    '....hhhllhhhhhhhhhhh....',
    '...hhhhhhhhhhhhhhhhhd...',
    '...hhhhhhh....hhhhhhd...',
    '...hhhhh........hhhdd...',
    '...hhh............hdd...',
    '...h................d...',
  ],
  ponytail: [
    '',
    '',
    '........hhhhhhhh........',
    '......hhhhhhhhhhhh......',
    '.....hhllllhhhhhhhh.....',
    '....hhllhhhhhhhhhhhh....',
    '...hhhhhhhhhhhhhhhhhd...',
    '...hhhhhhhhhhhhhhhhhd...',
    '...hhh....hhhhhhhhhdd...',
    '...hh..........hhhhdd...',
    '...h...............dd...',
  ],
  long: [
    '',
    '',
    '........hhhhhhhh........',
    '......hhhhhhhhhhhh......',
    '.....hhllllhhhhhhhh.....',
    '....hhllhhhhhhhhhhhh....',
    '...hhhhhhhhhhhhhhhhhd...',
    '..hhhhhhhhhhhhhhhhhhhd..',
    '..hhhhhhhhhhhhhhhhhhdd..',
    '..hhh.hh..hhh..hh.hhdd..',
    '..hh................dd..',
    '..hh................dd..',
    '..hh................dd..',
    '..hh................dd..',
    '..hh................dd..',
    '..hhh..............hdd..',
    '..hhh..............hdd..',
    '..hhhh............hhdd..',
    '..hhhh............hhdd..',
    '...hhh............hhd...',
  ],
  bob: [
    '',
    '',
    '........hhhhhhhh........',
    '......hhhhhhhhhhhh......',
    '.....hhllllhhhhhhhh.....',
    '....hhllhhhhhhhhhhhh....',
    '...hhhhhhhhhhhhhhhhhd...',
    '..hhhhhhhhhhhhhhhhhhhd..',
    '..hhhhhhhhhhhhhhhhhhdd..',
    '..hhhhhhhhhhhhhhhhhhdd..',
    '..hh................dd..',
    '..hh................dd..',
    '..hh................dd..',
    '..hhh..............hdd..',
    '..hhhh............hhdd..',
    '...hhhh..........hhdd...',
  ],
  curly: [
    '',
    '.......hhh.hhh.hh.......',
    '.....hhhhhhhhhhhhhh.....',
    '....hllhhhllhhhhhhhh....',
    '...hhlhhhhlhhhhhhhhhh...',
    '..hhhhhhhhhhhhhhhhhhhd..',
    '..hllhhhhhhhhhhhhhhhhd..',
    '.hhlhhhhhhhhhhhhhhhhhhd.',
    '.hhhhhhhhhhhhhhhhhhhhdd.',
    '.hhhh.hhh..hhh..hhh.hdd.',
    '..hhh...............hd..',
    '.hhhh...............hdd.',
    '.hhh.................dd.',
    '..hh.................d..',
  ],
  bald: ['', '', '', '', '', '', '........lll.............', '.......ll...............'],
}

// ─── The face ──────────────────────────────────────────────────

const EYES = {
  open: ['.......we......we.......', '.......ee......ee.......', '.......ee......ee.......'],
  shut: ['', '.......ee......ee.......'],
  /** Shut with laughing. */
  merry: ['', '.......ee......ee.......', '......e..e....e..e......'],
}
const MOUTH = {
  smile: ['.........m....m.........', '..........mmmm..........'],
  open: ['.........mmmmmm.........', '..........tttt..........'],
}

// ─── Clothes: t top, l lit, d shaded, D deeper, s skin, w white ─

const ARMS_LONG = [
  '......tt........dd......',
  '.....ttt........ddd.....',
  '.....tt..........dd.....',
  '.....tt..........dd.....',
  '.....tt..........dd.....',
  '.....ss..........ss.....',
  '.....ss..........ss.....',
]
const ARMS_SHORT = [
  '......tt........dd......',
  '.....ttt........ddd.....',
  '.....tt..........dd.....',
  '.....ss..........ss.....',
  '.....ss..........ss.....',
  '.....ss..........ss.....',
  '.....ss..........ss.....',
]
/** The guest's left arm, on the right of the picture, held up and out with an open hand. */
const HAND_UP = [
  '.......................sss.',
  '......................sssss',
  '......................sssss',
  '.......................sss.',
]
const ARM_UP = [
  '......................FFF..',
  '......................FFF..',
  '.....................FFF...',
  '....................ttt....',
  '...................ttt.....',
  '..................ttt......',
  '................tttt.......',
]
const HAND_UP_FROM = 9

const TOPS: Record<GuestbookAvatar['top'], readonly string[]> = {
  tshirt: [
    '........tttttttt........',
    '.......DtttttttdD.......',
    '.......DllllllldD.......',
    '.......DllllllldD.......',
    '.......DtttttttdD.......',
    '.......DtttttttdD.......',
    '.......DtttttttdD.......',
  ],
  shirt: [
    '........wwwttwww........',
    '.......DtwwDtwwdD.......',
    '.......DttttttddD.......',
    '.......DtttDtttdD.......',
    '.......DtttttttdD.......',
    '.......DtttDtttdD.......',
    '.......DtttttttdD.......',
  ],
  suit: [
    '........tDwwwwDd........',
    '.......DtDwrrwDdD.......',
    '.......DttDrrDddD.......',
    '.......DttDrrDddD.......',
    '.......DtttDDttdD.......',
    '.......DtttgttddD.......',
    '.......DtttttttdD.......',
  ],
  dress: [
    '........ttwwwwtt........',
    '........tttwwttt........',
    '........tttttttd........',
    '........DDDDDDDD........',
    '.......tttttttttd.......',
    '......ttlttttttttd......',
    '.....tttlttttlttttd.....',
    '....ttttlttttlttttdd....',
    '....llllllllllllllll....',
  ],
  hoodie: [
    '.......DDDDDDDDDD.......',
    '.......DtwttttwdD.......',
    '.......DtwttttwdD.......',
    '.......DtttttttdD.......',
    '.......DtDDDDDDdD.......',
    '.......DtDttttDdD.......',
    '.......DDDDDDDDDD.......',
  ],
}
const TOP_FROM = 19

// ─── Legs: b bottoms, d shaded, s skin, k shoes ────────────────

const HIPS = '.......bbbbbbbbbd.......'
/** Each leg on its own, so that one can be lifted. */
const LEGS: Record<GuestbookAvatar['bottom'], readonly [string, string][]> = {
  trousers: [
    ['.......bbbb.............', '.............bbbd.......'],
    ['.......bbbb.............', '.............bbbd.......'],
  ],
  shorts: [
    ['.......bbbb.............', '.............bbbd.......'],
    ['........ss..............', '..............ss........'],
  ],
  skirt: [
    ['........ss..............', '..............ss........'],
    ['........ss..............', '..............ss........'],
  ],
}
const SHOES: [string, string] = ['......kkkkk.............', '.............kkkkk......']
const SKIRT = ['......bbbbbbbbbbbd......', '.....bbblbbbblbbbbd.....', '.....bbblbbbblbbbbd.....']

// ─── Extras ────────────────────────────────────────────────────

/** f the frame, w the lens. */
const GLASSES = [
  '......ffff....ffff......',
  '....ffw..wffffw..wff....',
  '.....fw..wf..fw..wf.....',
  '.....fw..wf..fw..wf.....',
  '......ffff....ffff......',
]
/** c the cap, l lit, v its peak, w its badge. */
const CAP = [
  '..........vvvv..........',
  '.......cccccccccc.......',
  '.....cccccccccccccc.....',
  '....ccllccwwwwcccccc....',
  '...ccllcccwwwwccccccd...',
  '...cccccccwwwwccccccd...',
  '...ccccccccccccccccdd...',
  '....vvvvvvvvvvvvvvvv....',
  '...vvvvvvvvvvvvvvvvvv...',
]
/** p petals, P their shaded side, y the middle, g a leaf. */
const FLOWER = ['..pp.pp.', '.pppppPP', 'g.ppyyP.', '.pppyyPP', '..pPgPP.']
const BOWTIE = ['rrr..rrr', 'rrrRRrrr', 'rr.RR.rr']

export function avatarPixels(avatar: GuestbookAvatar, stance: Stance = {}): Pixels[] {
  const { hair, top, bottom, accessory, skinColor, hairColor, topColor, bottomColor } = avatar
  const { step = 0, arms, blink = false } = stance
  const out: Pixels[] = []
  const add = (y: number, rows: readonly string[], colours: Record<string, string>, x = 0) =>
    void out.push(...picture(y, rows, colours, x + REACH))

  const skin = { s: skinColor, d: shade(skinColor, -13) }
  const locks = {
    h: hairColor,
    l: shade(hairColor, 30),
    d: shade(hairColor, -24),
    r: shade(topColor, 12),
  }
  const cloth = {
    t: topColor,
    l: shade(topColor, 42),
    d: shade(topColor, -14),
    D: shade(topColor, -30),
    s: skinColor,
    w: WHITE,
    r: '#cf3f55',
    g: '#e8bd62',
    // a sleeve goes all the way up the arm, or stops short of the elbow
    F: top === 'tshirt' || top === 'dress' ? skinColor : topColor,
  }
  const legs = { b: bottomColor, l: shade(bottomColor, 18), d: shade(bottomColor, -18) }

  const behind = HAIR_BEHIND[hair]
  if (behind) add(BEHIND_FROM[hair as keyof typeof BEHIND_FROM], behind, locks)

  // legs, one foot off the ground when walking
  if (bottom !== 'skirt') add(26, [HIPS], legs)
  for (const side of [0, 1] as const) {
    const lift = step === side + 1 ? 2 : 0
    const rows = LEGS[bottom].map((pair) => pair[side])
    add(27 - lift, rows, { ...legs, s: skinColor })
    add(29 - lift, [SHOES[side], SHOES[side]], { k: SHOE })
  }
  if (bottom === 'skirt' && top !== 'dress') add(25, SKIRT, legs)

  // the body, then the arms over it
  add(TOP_FROM, TOPS[top], cloth)
  const sleeves = top === 'tshirt' || top === 'dress' ? ARMS_SHORT : ARMS_LONG
  const keep = (from: number, to: number) => sleeves.map((row) => row.slice(from, to))
  if (arms !== 'cheer') add(TOP_FROM, keep(0, 12), cloth)
  if (!arms) add(TOP_FROM, keep(12, 24), cloth, 12)

  add(5, HEAD, skin)

  // the face
  const eyes = arms === 'cheer' ? EYES.merry : blink ? EYES.shut : EYES.open
  add(10, eyes, { e: EYE, w: WHITE })
  const glasses = accessory === 'glasses'
  const cheek = blend(skinColor, BLUSH, 0.42)
  add(
    glasses ? 14 : 13,
    ['.....cc..........cc.....', '.....cc..........cc.....'].slice(glasses ? 1 : 0),
    {
      c: cheek,
    },
  )
  if (arms) add(13, MOUTH.open, { m: '#8a2f3c', t: '#f0868c' })
  else add(13, MOUTH.smile, { m: shade(blend(skinColor, '#7a2a30', 0.35), -34) })
  // with no hair to frame the face, eyebrows do
  if (hair === 'bald') add(8, ['......hhh......hhh......'], locks)

  // a cap hides whatever stands up from the head
  const front = accessory === 'cap' ? HAIR[hair].map((row, y) => (y < 8 ? '' : row)) : HAIR[hair]
  add(0, front, { ...locks, l: hair === 'bald' ? shade(skinColor, 45) : locks.l })

  switch (accessory) {
    case 'glasses':
      add(9, GLASSES, { f: '#6a4a3c', w: blend(skinColor, '#dff3ff', 0.62) })
      break
    case 'cap':
      add(1, CAP, {
        c: shade(topColor, -8),
        l: shade(topColor, 30),
        d: shade(topColor, -24),
        v: shade(topColor, -40),
        w: WHITE,
      })
      break
    case 'flower':
      add(2, FLOWER, { p: '#ff9dbb', P: '#ea6d95', y: '#ffdf70', g: '#6fae5b' }, 14)
      break
    case 'bowtie':
      add(18, BOWTIE, { r: '#d83a52', R: '#9c2239' }, 8)
      break
  }

  // raised arms, the hand rocking from the wrist
  if (arms) {
    const arm = [
      ...picture(HAND_UP_FROM, HAND_UP, cloth, REACH - (arms === 'wave2' ? 1 : 0)),
      ...picture(HAND_UP_FROM + HAND_UP.length, ARM_UP, cloth, REACH),
    ]
    out.push(...arm)
    if (arms === 'cheer') out.push(...arm.map((p) => ({ ...p, x: SPRITE_WIDTH - p.x - p.w })))
  }
  return out
}

/** Each look is painted once, pixel for pixel with room for its outline, then blown up. */
const looks = new Map<string, HTMLCanvasElement>()

function lookOf(avatar: GuestbookAvatar, stance: Stance): HTMLCanvasElement | null {
  const { hair, top, bottom, accessory, skinColor, hairColor, topColor, bottomColor } = avatar
  const colours = [skinColor, hairColor, topColor, bottomColor]
  const pose = [stance.step ?? 0, stance.arms ?? '', stance.blink ? 'z' : '']
  const key = [...pose, hair, top, bottom, accessory, ...colours].join('|')
  const known = looks.get(key)
  if (known) return known
  const canvas = document.createElement('canvas')
  canvas.width = SPRITE_WIDTH + 2
  canvas.height = SPRITE_HEIGHT + 2
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const pixels = avatarPixels(avatar, stance)
  for (const p of [...outlinePixels(pixels), ...pixels]) {
    ctx.fillStyle = p.color
    ctx.fillRect(p.x + 1, p.y + 1, p.w, p.h)
  }
  // the oldest goes first: dropping them all at once would have a full room painted in one frame
  if (looks.size >= 5000) looks.delete(looks.keys().next().value!)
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
  stance: Stance = {},
): void {
  const look = lookOf(avatar, stance)
  if (!look) return
  const left = Math.round(x - (SPRITE_WIDTH * scale) / 2)
  const top = Math.round(bottom - SPRITE_HEIGHT * scale)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(look, left - scale, top - scale, look.width * scale, look.height * scale)
}
