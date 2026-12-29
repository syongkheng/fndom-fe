/**
 * Original pixel art: the bride and groom, in the guests' style but larger and in their finery, with
 * the poses the day's moments need. They are drawn on the scenery's own pixel grid; the bride stands
 * on the left.
 */
import { outlinePixels, picture, type Pixels } from './sprite'

export const COUPLE_WIDTH = 40
export const COUPLE_HEIGHT = 48
/** Room either side of them for an arm held out; the pictures below are drawn without it. */
const REACH = 3
/** The middle of those pictures. */
const MIDDLE = 17

export type Who = 'bride' | 'groom'

export interface Pose {
  /** Walking frames 1 and 2; 0 stands. */
  step: 0 | 1 | 2
  /** Heads together with eyes shut, for the kiss. */
  lean: boolean
  /**
   * 'reach' takes the other's hand, 'cut' holds the outer one out as well, 'raise' lifts that one, and
   * 'wave' lifts it while keeping hold.
   */
  arm: 'rest' | 'reach' | 'cut' | 'raise' | 'wave'
  /** Whether the bride is holding her flowers. */
  bouquet: boolean
  /** Eyes shut for an instant. */
  blink?: boolean
}

export const STAND: Pose = { step: 0, lean: false, arm: 'rest', bouquet: true }

/** The top of a raised hand, in art pixels out and up from between a partner's feet. */
export const HAND = { x: 15, y: -33 }
/** And the groom's hand held out to cut. */
export const KNIFE_HAND = { x: 14, y: -16 }

type Colours = Record<string, string>
type Add = (y: number, rows: readonly string[], colours: Colours) => void

/** Adds pictures to `out`, moved `dx` across. */
const adder =
  (out: Pixels[], dx = 0): Add =>
  (y, rows, colours) =>
    void out.push(...picture(y, rows, colours, REACH + dx))

// ─── What they share: s skin, d its shaded side ────────────────

const HEAD = [
  '...........ssssssssssss...........',
  '.........ssssssssssssssss.........',
  '........ssssssssssssssssss........',
  '.......ssssssssssssssssssss.......',
  '.......sssssssssssssssssssd.......',
  '.......sssssssssssssssssssd.......',
  '.......sssssssssssssssssssd.......',
  '......sssssssssssssssssssssd......',
  '......sssssssssssssssssssssd......',
  '......sssssssssssssssssssssd......',
  '.......sssssssssssssssssssd.......',
  '.......ssssssssssssssssssdd.......',
  '.......ssssssssssssssssssdd.......',
  '........ssssssssssssssssdd........',
  '.........sssssssssssssddd.........',
  '...........sssssssssddd...........',
  '..............dddddd..............',
]
const HEAD_FROM = 8

/** e the eye, w its shine, i its lit lower edge, c a cheek, m the mouth. */
const EYES = [
  '..........eee........eee..........',
  '..........wwe........wwe..........',
  '..........wee........wee..........',
  '..........eie........eie..........',
]
const EYES_SHUT = [
  '',
  '',
  '.........e...e......e...e.........',
  '..........eee........eee..........',
]
const LASHES = ['.........e..............e.........']
const CHEEKS = ['........ccc............ccc........', '........ccc............ccc........']
const SMILE = ['..............m....m..............', '...............mmmm...............']
const PUCKER = ['', '................mm................']

function face(head: Add, { lean, blink }: Pose, tones: Colours, cheeks: string): void {
  head(HEAD_FROM, HEAD, tones)
  head(14, lean || blink ? EYES_SHUT : EYES, { e: '#2f1d27', w: '#ffffff', i: '#80503f' })
  head(18, CHEEKS, { c: cheeks })
  head(19, lean ? PUCKER : SMILE, tones)
}

// ─── The bride ─────────────────────────────────────────────────

const BRIDE = { s: '#f9d3b4', d: '#e6b08e', m: '#cb4460' }
const BRIDE_HAIR = { h: '#4f3126', l: '#8a5c40', d: '#35201a' }
const GOWN = { G: '#fbf4e8', L: '#ffffff', S: '#e6d8c6', D: '#c4af9a' }
const GOLD = '#ffd873'

const UPDO = [
  '..............hhhhhh..............',
  '............hhllhhhhhh............',
  '...........hhllhhhhhhhd...........',
  '...........hhhhhhhhhhdd...........',
  '............hhhhhhhhdd............',
  '..........hhhhhhhhhhhhhh..........',
  '........hhhhhhhhhhhhhhhhhh........',
  '.......hhllhhhhhhhhhhhhhhhh.......',
  '......hhllhhhhhhhhhhhhhhhhhd......',
  '......hhlhhhhhhhhhhhhhhhhhhd......',
  '......hhhhhhhhhhhhhhhhhhhhdd......',
  '.....hhhhhhhhhhh..hhhhhhhhhdd.....',
  '.....hhhhhhhh.......hhhhhhhdd.....',
  '.....hhhhh............hhhhhdd.....',
  '.....hhh..................hdd.....',
  '.....hh....................dd.....',
  '.....hh....................dd.....',
  '.....hh....................dd.....',
  '.....hhh..................hdd.....',
  '......hhh................hdd......',
  '......hh..................dd......',
  '.......hh................dd.......',
]
/** g gold, j a jewel. */
const TIARA = [
  '................gg................',
  '...........g...gjjg...g...........',
  '...........gg..gggg..gg...........',
  '..........gjgggjggjgggjg..........',
  '.........gggggggggggggggg.........',
]
const EARRINGS = ['.....g......................g.....', '.....j......................j.....']

const BODICE = [
  '............ssssssssss............',
  '..........ssssssssssssss..........',
  '..........ssLGGGssGGGSss..........',
  '...........sLGGGGGGGGSs...........',
  '............LGGGGGGGGS............',
  '............LGGDGGDGGS............',
  '............aAaaaaaaAa............',
]

const BOUQUET = [
  '..............pp..pp..............',
  '............gppPIIppPg............',
  '...........gIIpPIIPpPIIg..........',
  '..........ggIIiooOPIIiIig.........',
  '...........gppoooOppPIig..........',
  '...........gppPoOIIppPgg..........',
  '............ggpPIIiPggg...........',
  '..............ggggggg.............',
  '...............aa.aa..............',
  '...............a...a..............',
  '..............aa...a..............',
]
const BLOOMS = {
  p: '#ff9fb4',
  P: '#dd6485',
  I: '#fff6e2',
  i: '#e2c9a0',
  o: '#ffc19d',
  O: '#e08a66',
  g: '#5d9b56',
  a: '#f0c878',
}

/** The veil falls behind everything and, being sheer, has no outline. */
function veil(lean: boolean): Pixels[] {
  const out: Pixels[] = []
  const last = 40
  for (let y = 5; y <= last; y++) {
    const half = Math.min(16, Math.round(9 + (y - 5) * 0.24))
    const dx = lean ? (y < 22 ? 2 : y < 30 ? 1 : 0) : 0
    const x = REACH + MIDDLE - half + dx
    const edge = 'rgba(255, 255, 255, 0.95)'
    const sheer = y === last ? edge : 'rgba(255, 253, 248, 0.6)'
    out.push({ x, y, w: half * 2, h: 1, color: sheer })
    for (const at of [x, x + half * 2 - 1]) out.push({ x: at, y, w: 1, h: 1, color: edge })
  }
  return out
}

function skirt(out: Pixels[], step: Pose['step']): void {
  const [top, last] = [32, 47]
  const sway = step === 1 ? 1 : step === 2 ? -1 : 0
  const rect = (color: string, x: number, y: number, w: number) =>
    out.push({ x: REACH + x, y, w, h: 1, color })
  for (let y = top; y <= last; y++) {
    const half = Math.round(6 + 9 * ((y - top) / (last - top)) ** 0.7)
    const x = MIDDLE - half + (y >= 40 ? sway : 0)
    const wide = half * 2
    const at = (share: number) => x + Math.round(half + half * share)
    if (y === last) {
      // a scalloped lace hem
      for (let i = 0; i < wide; i += 4) rect(GOWN.L, x + i, y, Math.min(3, wide - i))
      continue
    }
    rect(GOWN.G, x, y, wide)
    rect(GOWN.L, x + 1, y, Math.max(1, Math.round(half * 0.5)))
    rect(GOWN.S, at(0.55), y, x + wide - at(0.55))
    // folds, and a band of flowers above the hem
    if (y > top + 3) {
      rect(GOWN.S, at(-0.42), y, 1)
      rect(GOWN.S, at(0.1), y, 1)
      rect(GOWN.D, at(0.62), y, 1)
    }
    if (y === last - 3 || y === last - 2) {
      for (let i = y % 2 ? 1 : 3; i < wide - 1; i += 5) rect('#ffc3cd', x + i, y, 2)
    }
  }
}

/** Her arms: s skin, d shaded. The outer one is on the left of the picture. */
const OUTER_BENT = [
  '.........ss.......................',
  '........ss........................',
  '........ss........................',
  '........ss........................',
  '........sss.......................',
  '.........ssss.....................',
  '...........sss....................',
]
const OUTER_DOWN = [
  '.........ss.......................',
  '........ss........................',
  '........ss........................',
  '.......sss........................',
  '.......ss.........................',
  '.......ss.........................',
  '......sss.........................',
  '......sss.........................',
]
const OUTER_UP = [
  '.ss...............................',
  'sssss.............................',
  'sssss.............................',
  '.ssss.............................',
  '.sss..............................',
  '.sss..............................',
  '.sss..............................',
  '..sss.............................',
  '..ssss............................',
  '...ssss...........................',
  '.....ssss.........................',
  '.......sssss......................',
]
const mirror = (rows: readonly string[]) => rows.map((row) => [...row].reverse().join(''))
/** Down and across to the other's hand, half way between them. */
const INNER_OUT = [
  '.......................ss.........',
  '........................ss........',
  '.........................ss.......',
  '..........................ss......',
  '...........................ss.....',
  '............................sss...',
  '.............................ssss.',
  '..............................sss.',
]

const lifted = ({ arm }: Pose) => arm === 'raise' || arm === 'wave'

function brideArms(add: Add, pose: Pose): void {
  const { arm, bouquet } = pose
  const bent = bouquet && !lifted(pose)
  if (lifted(pose)) add(15, OUTER_UP, BRIDE)
  else add(26, bent ? OUTER_BENT : OUTER_DOWN, BRIDE)
  if (arm === 'reach' || arm === 'wave') add(26, INNER_OUT, BRIDE)
  else add(26, mirror(bent ? OUTER_BENT : OUTER_DOWN), { ...BRIDE, s: BRIDE.d })
}

function bridePixels(pose: Pose): Pixels[] {
  const out: Pixels[] = []
  const body = adder(out)
  if (pose.step) {
    const toe = pose.step === 1 ? '...........kkkk...' : '...................kkkk'
    body(47, [toe], { k: '#f0c878' })
  }
  skirt(out, pose.step)
  body(25, BODICE, { ...GOWN, ...BRIDE, a: '#f0c878', A: '#fff0c0' })
  brideArms(body, pose)
  if (pose.bouquet && !lifted(pose)) body(29, BOUQUET, BLOOMS)

  const head = adder(out, pose.lean ? 2 : 0)
  face(head, pose, BRIDE, '#fba3a4')
  if (!pose.lean && !pose.blink) head(14, LASHES, { e: '#2f1d27' })
  head(0, UPDO, BRIDE_HAIR)
  head(4, TIARA, { g: GOLD, j: '#ffffff' })
  head(21, EARRINGS, { g: GOLD, j: '#ffffff' })
  return out
}

// ─── The groom ─────────────────────────────────────────────────

const GROOM = { s: '#f0be94', d: '#d79a70', m: '#a8504a' }
const GROOM_HAIR = { h: '#2d2327', l: '#66504c', d: '#1d161a' }
/** t the cloth, l lit, d shaded, D deepest, w his shirt, k a shoe. */
const SUIT = {
  t: '#4a5a94',
  l: '#6d7fbd',
  d: '#38457a',
  D: '#28315c',
  w: '#ffffff',
  W: '#dfdbe4',
  g: '#f0c878',
  k: '#2a222c',
  K: '#6a6078',
  s: GROOM.s,
}

const SIDE_PART = [
  '...........hhhhhhhhhhh............',
  '.........hhhhhhhhhhhhhhhh.........',
  '........hhllllhhhhhhhhhhhh........',
  '.......hhllhhhhhhhhhhhhhhhh.......',
  '......hhllhhhhhhhhhhhhhhhhhd......',
  '......hhhhhhhhhhhhhhhhhhhhhd......',
  '......hhhhhhhhhhhhhhhhhhhhdd......',
  '......hhhhhhhhhhhhhhhhhhhhdd......',
  '......hhhhhhhhhhhh...hhhhhdd......',
  '......hhhhhhh...........hhdd......',
  '......hhh................hdd......',
  '......hh..................dd......',
]
const BROWS = ['..........hhh........hhh..........']

const JACKET = [
  '..........tttwwwwwwwwttd..........',
  '.........tttDDwwwwwwDDtdd.........',
  '.........ltttDDwwwwDDtddd.........',
  '..........lttDDwwwwDDtdd..........',
  '..........ltttDDwwDDttdd..........',
  '..........lttttDWWDtttdd..........',
  '..........lttttDDDDtttdd..........',
  '..........ltttttDgtttddd..........',
  '..........ltttttDttttddd..........',
  '..........ltttttDgtttddd..........',
  '..........ltttttDttttddd..........',
  '..........ltttttDttttddd..........',
  '..........lttttDDDtttddd..........',
]
const BOW = [
  '............rrr....rrr............',
  '............rrrrRRrrrr............',
  '............rrr.RR.rrr............',
]
/** A rose in his buttonhole, matching her bouquet. */
const BUTTONHOLE = ['....................pp', '...................gpP', '....................g.']

/** One leg, on the left of the picture. */
const LEG = [
  '..........ttttttd.................',
  '..........lttttd..................',
  '..........lttttd..................',
  '..........lttttd..................',
  '..........lttttd..................',
  '..........lttttd..................',
  '..........lttttd..................',
  '........kKKkkkkk..................',
  '........kkkkkkkk..................',
  '........kkkkkkkk..................',
]

const SLEEVE_DOWN = [
  '.........tt.......................',
  '........lt........................',
  '.......ltt........................',
  '.......ltt........................',
  '.......ltt........................',
  '.......ltt........................',
  '.......ltt........................',
  '.......ltt........................',
  '.......www........................',
  '.......sss........................',
  '.......sss........................',
]
const SLEEVE_OUT = [
  '.........tt.......................',
  '........tt........................',
  '.......ttt........................',
  '......ttt.........................',
  '.....ttt..........................',
  '...wttt...........................',
  '.sssw.............................',
  '.sss..............................',
]
const SLEEVE_UP = [
  '................................ss.',
  '.............................sssss',
  '.............................sssss',
  '.............................ssss.',
  '..............................www.',
  '..............................ddd.',
  '..............................ddd.',
  '.............................ddd..',
  '............................dddd..',
  '...........................dddd...',
  '.........................dddd.....',
  '......................ddddd.......',
]

function groomPixels(pose: Pose): Pixels[] {
  const out: Pixels[] = []
  const body = adder(out)
  for (const side of [1, 2] as const) {
    const lift = pose.step === side ? 2 : 0
    const shaded = { ...SUIT, l: SUIT.t, t: SUIT.d, d: SUIT.D }
    body(38 - lift, side === 1 ? LEG : mirror(LEG), side === 1 ? SUIT : shaded)
  }
  body(25, JACKET, SUIT)
  const shaded = { ...SUIT, l: SUIT.d, t: SUIT.d, w: SUIT.W, s: GROOM.d }
  // the inner arm is on the left of the picture, on her side
  const joined = pose.arm === 'reach' || pose.arm === 'cut' || pose.arm === 'wave'
  body(26, joined ? SLEEVE_OUT : SLEEVE_DOWN, SUIT)
  if (lifted(pose)) body(15, SLEEVE_UP, { ...SUIT, d: SUIT.t })
  else if (pose.arm === 'cut') body(26, mirror(SLEEVE_OUT), SUIT)
  else body(26, mirror(SLEEVE_DOWN), shaded)
  body(28, BUTTONHOLE, BLOOMS)

  const head = adder(out, pose.lean ? -2 : 0)
  face(head, pose, GROOM, '#f29b86')
  head(12, BROWS, GROOM_HAIR)
  head(3, SIDE_PART, GROOM_HAIR)
  body(24, BOW, { r: '#d63a55', R: '#9c2239' })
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
