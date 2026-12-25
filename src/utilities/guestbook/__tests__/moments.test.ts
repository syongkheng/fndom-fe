import { describe, expect, it } from 'vitest'
import { MOMENT_MS, MOMENTS } from '@/constants/Guestbook'
import type { GuestbookMoment } from '@/interfaces/Guestbook.model'
import { COUPLE_HEIGHT, COUPLE_WIDTH, couplePixels, STAND, type Pose } from '../couple'
import { drawCake, drawEffects, drawProps, makeWay, sidle, type Show } from '../festivities'
import { pixel } from '../garden'
import {
  APART,
  cakeAt,
  coupleArea,
  coupleAt,
  Director,
  FLIGHT_MS,
  marks,
  THROW_MS,
} from '../moments'
import { PERSON } from '../sprite'
import { CARPET, floorSpots, lanterns, layoutWorld } from '../world'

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
  it('are put away for the march-in, the first dance and the flash, and no other time', () => {
    const held = MOMENTS.filter((moment) => {
      const director = new Director()
      director.play(moment, [])
      run(director, 5000)
      return director.holdsNotes
    })
    expect(held).toEqual(['march', 'dance', 'photo'])
  })

  it.each(MOMENTS)('keep off one fixed area that the couple never leave in the %s', (moment) => {
    const area = coupleArea(moment, stage)
    expect(coupleArea(moment, stage)).toBe(area)
    for (let t = 0; t <= MOMENT_MS[moment]; t += 250) {
      for (const { x, y } of Object.values(coupleAt(moment, t, stage)).slice(0, 2)) {
        expect(x - COUPLE_WIDTH / 2).toBeGreaterThanOrEqual(area.x - 1)
        expect(x + COUPLE_WIDTH / 2).toBeLessThanOrEqual(area.x + area.width + 1)
        expect(y).toBeLessThanOrEqual(area.y + area.height + 1)
      }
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

  it('walks a guest aside a step at a time, however far they are wanted', () => {
    let by = 0
    for (let frame = 0; frame < 100; frame++) {
      const next = sidle(by, -200, 1000 / 30)
      expect(Math.abs(next - by)).toBeLessThanOrEqual(4.01)
      by = next
    }
    expect(by).toBe(-200)
    // and after a tab was hidden for a while, still not all the way at once
    expect(sidle(0, 200, 60_000)).toBeLessThanOrEqual(12)
  })

  it('clears the carpet for the march, and moves nobody at any other time', () => {
    const director = new Director()
    const { x: middle } = stage.home
    const across = Array.from({ length: 161 }, (_, i) => middle - 80 + i)
    director.play('march', [])
    run(director, 5000)
    for (const x of across) {
      const from = Math.abs(makeWay(director, stage, x) - middle)
      expect(from).toBeGreaterThanOrEqual(CARPET + PERSON.half)
    }
    for (const moment of [...MOMENTS.filter((name) => name !== 'march'), null]) {
      director.play(moment ?? 'stop', [])
      run(director, 2000)
      expect(across.map((x) => makeWay(director, stage, x))).toEqual(across)
    }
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

  it.each(MOMENTS)('ends %s where they began, without a jump', (moment) => {
    let last = coupleAt(moment, MOMENT_MS[moment], stage)
    expect(last.bride).toMatchObject(home(-1))
    expect(last.groom).toMatchObject(home(1))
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
    for (const [width, height] of [
      [1512, 982],
      [3840, 2160],
      [1080, 1920],
      [2560, 720],
      [320, 568],
    ]) {
      const place = marks(layoutWorld(12, width!, height!))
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

  it('has the cake wheeled over to be cut, rather than going to it', () => {
    const cake = (elapsed: number) => cakeAt({ moment: 'cake', elapsed }, stage)
    expect(cake(0)).toEqual(stage.cake)
    // in front of them, between the two
    expect(cake(5000).x).toBe(stage.home.x)
    expect(cake(5000).y).toBeGreaterThan(coupleAt('cake', 5000, stage).bride.y)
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
        (['rest', 'reach', 'raise'] as const).flatMap((arm) =>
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
  const nothing = () => {}
  const ctx = {
    fillStyle: '' as unknown,
    fillRect(...rect: number[]) {
      if (typeof this.fillStyle === 'string') rects.push(rect)
    },
    save: nothing,
    restore: nothing,
    translate: nothing,
    scale: nothing,
    createRadialGradient: () => ({ addColorStop: nothing }),
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, rects }
}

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
        still: false,
        timeMs: t,
      }
      drawProps(show)
      drawEffects(show, { x: 120.4, y: 160.7 })
    }
    expect(rects.filter((rect) => rect.some((v) => !Number.isInteger(v / u)))).toEqual([])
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
