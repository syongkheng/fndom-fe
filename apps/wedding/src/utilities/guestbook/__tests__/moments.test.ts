import { afterEach, describe, expect, it, vi } from 'vitest'
import { GAP_MS, MOMENT_MS, MOMENTS } from '@/constants/Guestbook'
import type { GuestbookMoment } from '@/interfaces/Guestbook.model'
import { cakeArt } from '../banquet'
import { COUPLE_HEIGHT, COUPLE_WIDTH, couplePixels, STAND, type Pose } from '../couple'
import { COUPLE_WALK_FROM, COUPLE_WALK_MS, FADE_MS, GUESTS_GONE_MS } from '../farewell'
import { drawCake, drawEffects, drawHeadline, drawProps, type Show } from '../festivities'
import { pixel } from '../garden'
import {
  APART,
  cakeAt,
  coupleAlpha,
  coupleArea,
  coupleAt,
  coupleNow,
  Director,
  FLIGHT_MS,
  MARCH_FROM,
  marks,
  THROW_MS,
} from '../moments'
import { floorSpots, lanterns, layoutWorld } from '../world'

/** A laptop, a 4K screen, an upright one, a wide banner and a phone. */
const SCREENS = [
  [1512, 982],
  [3840, 2160],
  [1080, 1920],
  [2560, 720],
  [320, 568],
] as const
const layout = layoutWorld(12, 1512, 982)
const stage = marks(layout)
const run = (director: Director, ms: number, guests = [1, 2, 3]) => {
  for (let t = 0; t < ms; t += 100) director.tick(100, guests)
}

describe('the director', () => {
  it('plays a moment to its end, and a new one replaces it', () => {
    const director = new Director()
    director.play('cake', [])
    run(director, 1000)
    expect([director.moment, director.elapsed]).toEqual(['cake', 1000])
    director.play('kiss', [])
    expect([director.moment, director.elapsed, director.serial]).toEqual(['kiss', 0, 2])
    run(director, MOMENT_MS.kiss)
    expect(director.moment).toBeNull()
  })

  it('stops, switches the lights and ignores what it does not know', () => {
    const director = new Director()
    director.play('dance', [])
    director.play('lights', [])
    director.play('a_moment_of_the_future' as GuestbookMoment, [])
    expect([director.moment, director.evening]).toEqual(['dance', true])
    run(director, 3000)
    expect(director.dusk).toBe(1)
    director.play('stop', [])
    director.play('lights', [])
    run(director, 3000)
    expect([director.moment, director.evening, director.dusk]).toEqual([null, false, 0])
  })

  it('brings the evening for the finale and gives the day back', () => {
    const director = new Director()
    director.play('finale', [])
    run(director, 2000)
    expect(director.dusk).toBe(1)
    run(director, MOMENT_MS.finale)
    expect([director.moment, director.dusk]).toEqual([null, 0])
  })

  it('plays the whole day in order, with a breath between', () => {
    const director = new Director()
    director.playAll([1])
    const seen: (GuestbookMoment | null)[] = []
    for (let t = 0; t < 180_000; t += 100) {
      if (seen.at(-1) !== director.moment) seen.push(director.moment)
      director.tick(100, [1])
    }
    expect(seen.filter(Boolean)).toEqual([...MOMENTS])
    expect(seen).toHaveLength(MOMENTS.length * 2)
    expect(director.playingAll).toBe(false)
  })

  it('throws the bouquet to one of the guests there, and copes with none', () => {
    const director = new Director()
    director.play('bouquet', [7, 8, 9], () => 0.99)
    expect(director.catcher).toBe(9)
    director.play('bouquet', [], () => 0.5)
    expect(director.catcher).toBeNull()
  })
})

describe('notes while the couple move', () => {
  it('are put away for the march-in, first dance, flash and farewell, and no other time', () => {
    const held = MOMENTS.filter((moment) => {
      const director = new Director()
      director.play(moment, [])
      run(director, 5000)
      return director.holdsNotes
    })
    expect(held).toEqual(['march', 'dance', 'photo', 'farewell'])
  })

  it.each([...MOMENTS, null])(
    'keep off one fixed area that the couple never leave in the %s',
    (moment) => {
      const area = coupleArea(moment, stage)
      expect(coupleArea(moment, stage)).toBe(area)
      for (let t = 0; t <= (moment ? MOMENT_MS[moment] : 0); t += 250) {
        const { bride, groom } = coupleAt(moment, t, stage)
        for (const { x, y } of [bride, groom]) {
          expect(x - COUPLE_WIDTH / 2).toBeGreaterThanOrEqual(area.x - 1)
          expect(x + COUPLE_WIDTH / 2).toBeLessThanOrEqual(area.x + area.width + 1)
          expect(y).toBeLessThanOrEqual(area.y + area.height + 1)
        }
      }
    },
  )
})

describe('the stage and the director', () => {
  it('has the couple on it from a moment until a farewell runs out, and not after a reset', () => {
    const director = new Director()
    director.stage = 'away'
    expect([
      director.refuses('toast'),
      director.refuses('march'),
      director.refuses('stop'),
    ]).toEqual([true, false, false])
    director.play('march', [])
    expect([director.stage, director.refuses('toast')]).toEqual(['here', false])
    director.play('farewell', [])
    expect([director.stage, director.dark]).toEqual(['here', true])
    run(director, MOMENT_MS.farewell)
    expect([director.moment, director.stage, director.dark]).toEqual([null, 'gone', true])
    run(director, 3000)
    expect(director.dusk).toBe(1)
    director.play('reset', [])
    expect([director.stage, director.resets, director.dark]).toEqual(['away', 1, false])
  })

  it('leaves the couple where they are when a farewell is stopped part way', () => {
    const director = new Director()
    director.play('farewell', [])
    run(director, 10_000)
    director.play('stop', [])
    expect([director.moment, director.stage, director.dark]).toEqual([null, 'here', false])
  })

  it('knows what is still to follow the march-in, until it begins', () => {
    const director = new Director()
    director.play('march', [])
    director.after('toast')
    expect(director.waiting).toBe('toast')
    // the couple have arrived, and it has not begun
    director.tick(MOMENT_MS.march, [])
    expect([director.moment, director.waiting]).toEqual([null, 'toast'])
    director.tick(GAP_MS, [])
    expect([director.moment, director.waiting]).toEqual(['toast', null])
  })

  it('ends the whole day with the farewell', () => {
    const director = new Director()
    director.stage = 'away'
    director.playAll([])
    run(director, 200_000)
    expect([director.moment, director.stage, director.playingAll]).toEqual([null, 'gone', false])
    expect(MOMENTS.at(-1)).toBe('farewell')
  })
})

describe('the farewell', () => {
  const at = (t: number, still = false) => coupleAt('farewell', t, stage, still)

  it('keeps the couple at their place, waving, until the last guest has gone', () => {
    const arms = new Set<string>()
    for (let t = 0; t <= GUESTS_GONE_MS; t += 100) {
      const { bride, groom } = at(t)
      expect([bride.y, groom.y]).toEqual([stage.home.y, stage.home.y])
      arms.add(bride.pose.arm)
    }
    expect(arms).toEqual(new Set(['reach', 'wave']))
  })

  it('then takes them down the carpet hand in hand, out of sight', () => {
    const half = at(COUPLE_WALK_FROM + COUPLE_WALK_MS / 2)
    expect(Math.abs(half.bride.y - (stage.home.y + stage.door.y) / 2)).toBeLessThanOrEqual(1)
    expect([half.bride.pose.arm, half.groom.pose.arm]).toEqual(['reach', 'reach'])
    expect(half.bride.pose.step).not.toBe(0)
    const end = at(MOMENT_MS.farewell)
    expect(end.bride.y).toBe(stage.door.y)
    // the whole of them is below the foot of the screen
    expect((end.bride.y - COUPLE_HEIGHT) * pixel(layout)).toBeGreaterThan(layout.height)
  })

  it('only fades them, with less motion', () => {
    const before = at(COUPLE_WALK_FROM - 1, true)
    const gone = at(COUPLE_WALK_FROM + FADE_MS, true)
    expect([before.bride.y, gone.bride.y]).toEqual([stage.home.y, stage.door.y])
    const alpha = (elapsed: number) => coupleAlpha({ moment: 'farewell', elapsed }, true)
    expect([alpha(COUPLE_WALK_FROM), alpha(COUPLE_WALK_FROM + FADE_MS)]).toEqual([1, 0])
    expect(alpha(COUPLE_WALK_FROM + FADE_MS / 2)).toBeCloseTo(0.5)
  })

  it('has them out of sight whenever they are not on the stage', () => {
    for (const where of ['away', 'gone'] as const) {
      const director = { stage: where, moment: null, elapsed: 0, catcher: null }
      expect(coupleNow(director, stage).bride.y).toBe(stage.door.y)
    }
  })
})

describe('what can change under the director', () => {
  it('throws to someone else if the catcher is removed, and to nobody if all have gone', () => {
    const director = new Director()
    director.play('bouquet', [1, 2], () => 0)
    director.tick(100, [1, 2])
    expect(director.catcher).toBe(1)
    director.tick(100, [2])
    expect(director.catcher).toBe(2)
    director.tick(100, [])
    expect(director.catcher).toBeNull()
  })

  it('ignores a cue named like something every object has', () => {
    const director = new Director()
    director.play('constructor' as GuestbookMoment, [])
    expect(director.moment).toBeNull()
  })

  it('leaves the bride holding the flowers when there is nobody to catch them', () => {
    const after = THROW_MS + 100
    expect(coupleAt('bouquet', after, stage, false, false).bride.pose.bouquet).not.toBe(false)
    expect(coupleAt('bouquet', after, stage, false, true).bride.pose.bouquet).toBe(false)
  })

  it.each([
    [844, 390],
    [640, 360],
    [1920, 384],
    [1280, 320],
    [1920, 480],
  ])('stands the couple up whole on a %i by %i screen', (width, height) => {
    const strip = layoutWorld(12, width, height)
    const u = pixel(strip)
    expect((marks(strip).home.y - COUPLE_HEIGHT) * u).toBeGreaterThanOrEqual(0)
  })
})

describe('the couple', () => {
  const home = (side: number) => ({ x: stage.home.x + side * APART, y: stage.home.y })

  it.each(MOMENTS)('ends %s where they should be, without a jump', (moment) => {
    let last = coupleAt(moment, MOMENT_MS[moment], stage)
    // all but the farewell end where they began: after that one they have gone down the carpet
    const end = moment === 'farewell' ? stage.door.y : stage.home.y
    expect(last.bride).toMatchObject({ ...home(-1), y: end })
    expect(last.groom).toMatchObject({ ...home(1), y: end })
    // no step of the way is a leap, past the arrival at the doors
    last = coupleAt(moment, 0, stage)
    for (let t = 33; t <= MOMENT_MS[moment]; t += 33) {
      const now = coupleAt(moment, t, stage)
      for (const who of ['bride', 'groom'] as const) {
        const far = Math.hypot(now[who].x - last[who].x, now[who].y - last[who].y)
        expect(far, `${moment} ${who} at ${t}`).toBeLessThan(6)
      }
      last = now
    }
  })

  // to part them, even for a moment, is a bad omen at a wedding
  it.each([...MOMENTS, null])('is never parted in the %s, on any screen', (moment) => {
    for (const [width, height] of SCREENS) {
      const place = marks(layoutWorld(12, width, height))
      for (const still of [false, true]) {
        for (let t = 0; t <= (moment ? MOMENT_MS[moment] : 0); t += 33) {
          const { bride, groom } = coupleAt(moment, t, place, still)
          const apart = groom.x - bride.x
          const together = apart > 0 && apart <= APART * 2 && bride.y === groom.y
          expect(together, `${width}×${height} at ${t}: ${apart} apart`).toBe(true)
        }
      }
    }
  })

  it('stands near enough for their hands to meet', () => {
    const reach: Pose = { ...STAND, arm: 'reach' }
    const hers = Math.max(...couplePixels('bride', reach).map((p) => p.x + p.w)) - APART
    const his = Math.min(...couplePixels('groom', reach).map((p) => p.x)) + APART
    expect(hers).toBeGreaterThanOrEqual(his)
  })

  it.each(SCREENS)('waits out of sight until the carpet is clear (%i×%i)', (width, height) => {
    const world = layoutWorld(12, width, height)
    const { bride, groom } = coupleAt('march', MARCH_FROM, marks(world))
    for (const { y } of [bride, groom]) {
      expect((y - COUPLE_HEIGHT) * pixel(world)).toBeGreaterThanOrEqual(height)
    }
  })

  it('walks in under the arch and straight up the carpet, hand in hand', () => {
    const way = Array.from({ length: MOMENT_MS.march / 100 }, (_, i) =>
      coupleAt('march', i * 100, stage),
    )
    expect(way[0].bride.y).toBe(stage.door.y)
    expect(new Set(way.map(({ bride, groom }) => (bride.x + groom.x) / 2))).toEqual(
      new Set([stage.home.x]),
    )
    const heights = way.map(({ bride }) => bride.y)
    expect(heights).toEqual([...heights].sort((a, b) => b - a))
    expect(way.every((c) => [c.bride, c.groom].every((p) => p.pose.arm === 'reach'))).toBe(true)
  })

  it('leans in to kiss, and lets go of the flowers', () => {
    const kiss = coupleAt('kiss', 3000, stage)
    expect(kiss.bride.pose.lean && kiss.groom.pose.lean).toBe(true)
    expect(kiss.groom.x - kiss.bride.x).toBeLessThan(APART * 2)
    expect(coupleAt('bouquet', THROW_MS + FLIGHT_MS, stage).bride.pose.bouquet).toBe(false)
  })

  it('has the cake wheeled up to them and back again', () => {
    const cake = (elapsed: number) => cakeAt({ moment: 'cake', elapsed }, stage)
    expect(cake(0)).toEqual(stage.cake)
    expect(cake(5000).x).toBeLessThan(stage.cake.x)
    expect(cake(MOMENT_MS.cake)).toEqual(stage.cake)
    expect(cakeAt({ moment: null, elapsed: 0 }, stage)).toEqual(stage.cake)
  })

  it('stays put for a screen asking for less motion', () => {
    for (const t of [0, 3000, 9000]) {
      expect(coupleAt('march', t, stage, true).bride).toMatchObject(home(-1))
    }
    expect(coupleAt('dance', 5000, stage, true).bride.turned).toBeUndefined()
  })

  it('is drawn inside its own grid in every pose', () => {
    const poses: Pose[] = [0, 1, 2].flatMap((step) =>
      [true, false].flatMap((lean) =>
        (['rest', 'reach', 'cut', 'raise'] as const).flatMap((arm) =>
          [true, false].map((bouquet) => ({ step: step as Pose['step'], lean, arm, bouquet })),
        ),
      ),
    )
    for (const who of ['bride', 'groom'] as const) {
      for (const pose of poses) {
        const outside = couplePixels(who, pose).filter(
          ({ x, y, w, h }) =>
            x < -1 || y < -1 || x + w > COUPLE_WIDTH + 1 || y + h > COUPLE_HEIGHT + 1,
        )
        expect(outside, `${who} ${JSON.stringify(pose)}`).toEqual([])
      }
    }
  })
})

/** A canvas context that notes the blocks of flat colour painted on it, and takes all else. */
function recorder() {
  const rects: number[][] = []
  /** Those that are not shadows. */
  const solids: number[][] = []
  const nothing = () => {}
  const ctx = {
    fillStyle: '' as unknown,
    fillRect(...rect: number[]) {
      if (typeof this.fillStyle !== 'string') return
      rects.push(rect)
      if (!this.fillStyle.startsWith('rgba')) solids.push(rect)
    },
    drawImage: nothing,
    save: nothing,
    restore: nothing,
    translate: nothing,
    scale: nothing,
    createRadialGradient: () => ({ addColorStop: nothing }),
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, rects, solids }
}

/** Something painted once on a canvas of its own, as in a browser. */
function painted<T>(art: () => T) {
  const { ctx, solids } = recorder()
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx as never)
  return { art: art()!, solids }
}
afterEach(() => vi.restoreAllMocks())

describe('the cake', () => {
  const { art, solids } = painted(cakeArt)
  const left = Math.min(...solids.map(([x]) => x)) - art!.x
  /** From between the groom's feet to the end of the arm at his side. */
  const reach = (arm: Pose['arm']) =>
    Math.max(...couplePixels('groom', { ...STAND, arm }).map(({ x, w }) => x + w)) -
    COUPLE_WIDTH / 2

  // in the march and the first dance they go about in front of it; this is while they stand
  const standing = [...MOMENTS.filter((name) => name !== 'march' && name !== 'dance'), null]

  // not even while it is being wheeled past
  it.each(SCREENS)('is never over the groom, or between the two of them (%i×%i)', (w, h) => {
    const place = marks(layoutWorld(12, w, h))
    const side = reach('rest')
    let nearest = Infinity
    for (const still of [false, true]) {
      for (const moment of standing) {
        for (let t = 0; t <= (moment ? MOMENT_MS[moment] : 0); t += 50) {
          const { x } = cakeAt({ moment, elapsed: t }, place, still)
          const { groom } = coupleAt(moment, t, place, still)
          nearest = Math.min(nearest, x + left - (groom.x + side))
        }
      }
    }
    expect(nearest).toBeGreaterThanOrEqual(0)
  })

  it('is within the reach of his knife', () => {
    const { x } = cakeAt({ moment: 'cake', elapsed: 5000 }, stage)
    const { groom, bride } = coupleAt('cake', 5000, stage)
    expect([bride.pose.arm, groom.pose.arm]).toEqual(['reach', 'cut'])
    expect(groom.x + reach('cut')).toBeGreaterThanOrEqual(x + left)
  })
})

describe('what each moment paints', () => {
  const u = pixel(layout)

  it.each(MOMENTS)('keeps %s on the art grid', (moment) => {
    const { ctx, rects } = recorder()
    const director = new Director()
    director.play(moment, [1], () => 0)
    for (let t = 0; t < MOMENT_MS[moment]; t += 130) {
      director.elapsed = t
      const show: Show = {
        ctx,
        u,
        size: { width: 1512, height: 982 },
        director,
        marks: stage,
        couple: coupleAt(moment, t, stage),
        ground: layout.floor.y / u,
        coupleFoot: 270,
        still: false,
        timeMs: t,
      }
      drawCake(show)
      drawProps(show)
      drawEffects(show, { x: 120.4, y: 160.7 })
    }
    expect(rects.filter((rect) => rect.some((v) => !Number.isInteger(v / u)))).toEqual([])
  })
})

describe('the group photo’s print', () => {
  it('is one director’s own: a replay taken back, counting again, takes its own', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const drawn: unknown[] = []
    const canvas = document.createElement('canvas')
    canvas.width = 1512
    const own: Record<string | symbol, unknown> = {
      canvas,
      measureText: () => ({ width: 40 }),
      createLinearGradient: () => ({ addColorStop: () => {} }),
      drawImage: (image: unknown) => drawn.push(image),
    }
    const ctx = new Proxy(own, {
      get: (held, name) => (name in held ? held[name] : () => {}),
      set: () => true,
    }) as unknown as CanvasRenderingContext2D
    /** A director well into its first photo, the print held up. */
    const photo = () => {
      const director = new Director()
      director.play('photo', [])
      director.elapsed = 6000
      return director
    }
    const printFor = (director: Director) => {
      drawn.length = 0
      const size = { width: 1512, height: 982 }
      drawHeadline(
        { ctx, size, director, couple: coupleAt('photo', 0, stage), coupleFoot: 270 } as Show,
        { say: (key) => key, title: 'Mei & Jun', catcherName: null },
        { y: 40, size: 24 },
      )
      return drawn[0]
    }

    const first = photo()
    const print = printFor(first)
    expect(print).toBeInstanceOf(HTMLCanvasElement)
    expect(printFor(first)).toBe(print)
    expect(printFor(photo())).not.toBe(print)
  })
})

describe('the aisle lanterns', () => {
  it.each([
    [12, 1512, 982],
    [50, 1920, 1080],
    [12, 768, 2048],
  ])('are never stood in front of (%i tables, %i×%i)', (tables, width, height) => {
    const world = layoutWorld(tables, width, height)
    const { floor } = world
    const size = Math.min(world.scale, 3)
    const posts = lanterns(world)
    expect(posts.length).toBeGreaterThan(0)
    for (const spot of floorSpots(world)) {
      const x = floor.x + spot.x * floor.width
      const y = floor.y + spot.y * floor.height
      // a guest's sprite reaches 6 of their pixels each way and 23 up
      const covering = posts.filter(
        (p) => Math.abs(x - p.x) < 6 * size && y > p.y && y - 18 * size < p.y - 4 * pixel(world),
      )
      expect(covering).toEqual([])
    }
  })
})
