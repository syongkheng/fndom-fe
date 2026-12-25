/**
 * Original pixel art: the lotus ponds either side of the way in. The stone, pads and flowers are still;
 * the koi and a pair of mandarin ducks, who keep together for life, swim about.
 */
import { noise, stamp, type Brush } from './paint'
import { P } from './palette'
import { outlinePixels, picture } from './sprite'
import { doorway, pixel, type Area, type WorldLayout } from './world'

/** Both ponds, the water only, in art pixels. They run off the screen at its sides and foot. */
export function ponds(layout: WorldLayout, width: number, height: number): Area[] {
  const u = pixel(layout)
  const { entrance } = layout
  const { from, to } = doorway(layout)
  const y = Math.round((entrance.y + entrance.height * 0.3) / u) + 13
  const pond = (x: number, right: number) => ({
    x: Math.round(x),
    y,
    width: Math.max(0, Math.round(right - x)),
    height: Math.max(0, height - y),
  })
  return [pond(0, from / u - 8), pond(to / u + 8, width)]
}

/** A round leaf on the water with a notch in it. */
function pad(b: Brush, x: number, y: number, rx: number): void {
  const ry = Math.max(2, Math.round(rx * 0.5))
  b.oval(P.water[4], x + 1, y + 2, rx, ry)
  b.oval(P.leaf[3], x, y + 1, rx, ry)
  b.oval(P.leaf[1], x, y, rx, ry)
  b.oval(P.leaf[0], x - 1, y - 1, rx * 0.55, ry * 0.5)
  b.rect(P.water[3], x + rx * 0.35, y, rx * 0.65, 1)
}

const LOTUS = [
  '.....p.....',
  '..p.pPp.p..',
  '..pppPppp..',
  'pp.ppPpp.pp',
  '.pppyyyppp.',
  '..pPPPPPp..',
  '...PPPPP...',
]
const LOTUS_TONES = { p: P.rose[1], P: P.rose[2], y: P.gold[1] }

function lotus(b: Brush, x: number, y: number): void {
  for (const at of picture(y, LOTUS, LOTUS_TONES, x - 5)) b.rect(at.color, at.x, at.y, at.w, at.h)
}

const FROG = ['.w...w.', 'wkg.gkw', '.ggggg.', 'gglllgg', 'gg.l.gg']

/** Water inside a stone kerb, with lotus along its edges where nothing swims. */
export function pondArt(b: Brush, pond: Area, side: number): void {
  const { x, y, width, height } = pond
  if (width < 4 || height < 4) return
  const [lit, light, mid, shade, deep] = P.stone
  const near = side ? x - 4 : x
  b.rect(P.shadow, near, y - 2, width + 4, height)
  b.rect(lit, near, y - 5, width + 4, 1)
  b.rect(light, near, y - 4, width + 4, 3)
  b.rect(shade, near, y - 1, width + 4, 1)
  // the kerb's inner end, by the way in
  const end = side ? x - 4 : x + width
  b.rect(light, end, y - 4, 4, height + 4)
  b.rect(side ? lit : shade, side ? end : end + 3, y - 4, 1, height + 4)
  for (let at = near + 9; at < near + width; at += 13) b.rect(mid, at, y - 4, 1, 3)

  b.rect(P.water[3], x, y, width, height)
  b.rect(deep, x, y, width, 1)
  b.rect(P.water[4], x, y + 1, width, 2)
  // the sky lies on the water in broad soft bands
  for (let i = 0; i < (width * height) / 90; i++) {
    const at = side * 700 + i * 3
    const long = 5 + noise(at, 12)
    b.rect(
      noise(at + 1, 3) ? P.water[2] : P.water[1],
      x + noise(at + 2, Math.max(1, width - long)),
      y + 5 + noise(at + 3, Math.max(1, height - 6)),
      long,
      1,
    )
  }
  const room = Math.max(1, Math.floor(width / 26))
  for (let i = 0; i < room; i++) {
    const at = x + ((i + 0.5) / room) * width + noise(i + side * 9, 9) - 4
    const top = i % 2 === 0
    const row = top ? y + 6 : y + height - 6
    pad(b, at, row, 7)
    if (i % 3 === 1) pad(b, at + 9, row + (top ? 2 : -2), 5)
    if (i % 2 === side) lotus(b, at - 2, row - 6)
    if (side && i === room - 1) {
      const tones = { g: '#5fae4c', l: '#c9e88f', w: '#f4ffe0', k: '#22321f' }
      for (const p of picture(row - 5, FROG, tones, Math.round(at) + 1)) {
        b.rect(p.color, p.x, p.y, p.w, p.h)
      }
    }
  }
}

/** The drake in his colours and the hen in hers, both facing right. */
const DRAKE = [
  '.........gggg......',
  '........ggggggg....',
  '.......oogggwwww...',
  '.......ooowwwkkw...',
  '......ooowwwwkkwrrr',
  '......ooowwwwwwwrr.',
  '......oooowwwcc....',
  '..o....oooooww.....',
  '.ooo....opppp......',
  '.oooo.wwppppppp....',
  'bboooowwppppppp....',
  'bbbyyyyyypppppp....',
  '.bbyyyyyyyyppp.....',
  '...wwwwwwwwww......',
]
const HEN = [
  '...................',
  '.........aaaaa.....',
  '........aaaaaaa....',
  '.......aaaawwkka...',
  '.......aaawwwkkarrr',
  '.......aaaawwwaarr.',
  '.......aaaaaacc....',
  '........aaaaaa.....',
  '.........aaaaa.....',
  'd.....ddddaaaaa....',
  'dd..ddddddddaaaa...',
  'ddddwddwddwdaaaa...',
  '.dddddddddddaaa....',
  '...wwwwwwwwww......',
]
const DUCKS = {
  g: '#3f9a72',
  o: '#f39a45',
  w: '#fffaf0',
  k: '#2a1a24',
  c: '#ffb0a0',
  r: '#ec5b50',
  p: '#9a5aa8',
  b: '#5b80c4',
  y: '#f2cc84',
  a: '#b8a698',
  d: '#94806f',
}
const DUCK = { width: 21, height: 16 }

const duck = (rows: readonly string[]) =>
  stamp(DUCK.width, DUCK.height, 0, 0, (b) => {
    const body = picture(1, rows, DUCKS, 1)
    for (const p of [...outlinePixels(body), ...body]) b.rect(p.color, p.x, p.y, p.w, p.h)
  })
/** Hen and drake. */
const PAIR = [duck(HEN), duck(DRAKE)]

/** From nose to tail, facing right. */
const KOI = ['..w.....', 'ooowoow.', '.owooooo', 'ooowoow.']

type Fill = (color: string, x: number, y: number, w: number, h: number) => void

/** Draws something that faces right at (`x`, `y`) in art pixels, or turned round to the left. */
function drawFacing(
  ctx: CanvasRenderingContext2D,
  image: HTMLCanvasElement,
  x: number,
  y: number,
  u: number,
  right: boolean,
): void {
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.translate((right ? x : x + image.width) * u, y * u)
  ctx.scale(right ? u : -u, u)
  ctx.drawImage(image, 0, 0)
  ctx.restore()
}

const koi = (body: string, patch: string) =>
  stamp(8, 4, 0, 0, (b) => {
    for (const p of picture(0, KOI, { o: body, w: patch })) b.rect(p.color, p.x, p.y, p.w, p.h)
  })
const KOIS = [koi('#ee7b3d', '#fff3e2'), koi('#f7f0e4', '#ee7b3d')]

/** The ponds' life: koi, the ducks and light on the water; `u` is screen pixels to an art pixel. */
export function drawPonds(
  ctx: CanvasRenderingContext2D,
  [left, right]: Area[],
  u: number,
  timeMs: number,
): void {
  const fill: Fill = (color, x, y, w, h) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x) * u, Math.round(y) * u, w * u, h * u)
  }
  for (const [side, pond] of [left, right].entries()) {
    const { x, y, width, height } = pond
    if (width < 24 || height < 14) continue
    // light moving on the water
    for (let i = 0; i < width / 16; i++) {
      const beat = Math.floor(timeMs / 700 + i * 0.37) + i * 7
      const long = 2 + (beat % 3)
      const at = x + noise(beat * 3 + side, Math.max(1, Math.round(width - long)))
      fill(
        P.water[0],
        at,
        y + 4 + noise(beat * 5 + side, Math.max(1, Math.round(height - 6))),
        long,
        1,
      )
    }
    const reach = width / 2 - 14
    const middle = x + width / 2
    for (let i = 0; i < Math.min(4, width / 40); i++) {
      const pace = timeMs / (5200 + i * 1300) + i * 1.9 + side
      const image = KOIS[i % 2]()?.image
      if (!image) continue
      const at = Math.round(middle + Math.sin(pace) * reach) - 4
      const deep = Math.round(y + height * (0.4 + 0.12 * (i % 3)) + Math.sin(pace * 3) * 2)
      drawFacing(ctx, image, at, deep, u, Math.cos(pace) > 0)
    }
    if (side) continue
    // the pair, always side by side
    const pace = timeMs / 11_000
    const away = Math.max(0, reach - 12)
    const afloat = y + height * 0.6 - 12 + Math.round(Math.sin(timeMs / 700))
    for (const [i, art] of PAIR.entries()) {
      const from = Math.round(middle + Math.sin(pace) * away) - DUCK.width + i * (DUCK.width - 1)
      fill(P.water[1], from, afloat + DUCK.height, DUCK.width - 2, 1)
      fill(P.water[4], from + 3, afloat + DUCK.height - 1, DUCK.width - 7, 1)
      const image = art()?.image
      if (image) drawFacing(ctx, image, from, Math.round(afloat), u, Math.cos(pace) > 0)
    }
  }
}
