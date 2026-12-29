/** The couple's stage, and the end of the day: who is in the room, and how they leave it. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HI_MS, MOMENT_MS } from '@/constants/Guestbook'
import type {
  GuestbookGuest,
  GuestbookPlayedCue,
  GuestbookWallServerMessage,
} from '@/interfaces/Guestbook.model'
import { COUPLE_WALK_FROM, COUPLE_WALK_MS, departure, GUESTS_GONE_MS } from '../farewell'
import { WallModel } from '../wallModel'
import {
  aisle,
  crosses,
  doorSpot,
  floorSpots,
  frontRow,
  inside,
  layoutWorld,
  walls,
  wayOut,
  type Point,
} from '../world'

/** A laptop, an upright screen and a wide banner. */
const SCREENS = [
  [1512, 982],
  [1080, 1920],
  [2560, 720],
] as const

const guest = (id: number, nickname = `G${id}`): GuestbookGuest => ({
  id,
  nickname,
  avatar: {} as never,
})

const snapshot = (guests: number, recent?: [GuestbookPlayedCue, number][]) =>
  ({
    type: 'snapshot',
    title: 'T',
    tableCount: 12,
    isOpen: true,
    isPaused: false,
    guests: Array.from({ length: guests }, (_, i) => guest(i + 1)),
    messages: [],
    ...(recent && { recent: recent.map(([cue, ago]) => ({ cue, ago })) }),
  }) satisfies GuestbookWallServerMessage

/** The screen of a real day: the couple have yet to march in. */
function wall(guests = 6, recent?: [GuestbookPlayedCue, number][], newcomers?: number[]) {
  const layout = layoutWorld(12, 1512, 982)
  const model = new WallModel(() => 0.5, false, 'away')
  model.setFloor(floorSpots(layout), frontRow(layout), walls(layout), aisle(layout))
  model.apply({ ...snapshot(guests, recent), newcomers })
  return { model, layout }
}

const run = (model: WallModel, ms: number) => {
  for (let t = 0; t < ms; t += 100) model.tick(100)
}

const here = (model: WallModel) =>
  [...model.actors.keys()].filter((id) => model.present(id)).sort((a, b) => a - b)

/** March in, let them arrive, and say goodbye to the end. */
function farewellOf(model: WallModel) {
  model.press('march')
  run(model, MOMENT_MS.march)
  model.press('farewell')
  run(model, MOMENT_MS.farewell)
}

describe('the way out', () => {
  it.each(SCREENS)('takes a full room through the arch in time on %i x %i', (width, height) => {
    const layout = layoutWorld(30, width, height)
    const way = wayOut(layout)
    const ponds = walls(layout)
    const places = floorSpots(layout)
    let early = 0
    places.forEach((from, i) => {
      const id = i + 1
      let last: Point = from
      let gone = false
      for (let t = 0; t <= GUESTS_GONE_MS && !gone; t += 100) {
        const leaving = departure(id, from, t, way, false)
        if (leaving === 'gone') gone = true
        else {
          // a walk, not a jump, and never into a pond or a border
          expect(Math.abs(leaving.at.y - last.y)).toBeLessThan(0.05)
          expect(ponds.some((pond) => inside(leaving.at, pond))).toBe(false)
          expect(ponds.some((pond) => crosses(last, leaving.at, pond))).toBe(false)
          if (leaving.walking && t < 1500) early++
          last = leaving.at
        }
      }
      expect(gone, `guest ${id}`).toBe(true)
    })
    // nobody sets out at once
    expect(early).toBe(0)
  })

  it('goes a few at a time: parties set out at their own moments, not all together', () => {
    const layout = layoutWorld(12, 1512, 982)
    const way = wayOut(layout)
    const starts = floorSpots(layout)
      .slice(0, 150)
      .map((from, i) => {
        for (let t = 0; ; t += 100) {
          const leaving = departure(i + 1, from, t, way, false)
          if (leaving === 'gone' || leaving.walking) return t
        }
      })
      .sort((a, b) => a - b)
    expect(starts.at(-1)! - starts[0]!).toBeGreaterThan(8000)
    // no second of it empties the room
    for (const from of starts) {
      expect(starts.filter((at) => at >= from && at < from + 1000).length).toBeLessThan(50)
    }
  })

  it('has some wave goodbye before they go', () => {
    const layout = layoutWorld(12, 1512, 982)
    const way = wayOut(layout)
    const waved = floorSpots(layout)
      .slice(0, 100)
      .filter((from, i) =>
        Array.from({ length: 210 }, (_, step) => departure(i + 1, from, step * 100, way, false))
          .filter((leaving) => leaving !== 'gone')
          .some((leaving) => leaving !== 'gone' && leaving.waving && !leaving.walking),
      )
    expect(waved.length).toBeGreaterThan(30)
    expect(waved.length).toBeLessThan(90)
  })

  it('only fades them where they stand with less motion', () => {
    const layout = layoutWorld(12, 1512, 982)
    const way = wayOut(layout)
    const from = floorSpots(layout)[7]!
    const seen = new Set<number>()
    for (let t = 0; t <= GUESTS_GONE_MS; t += 100) {
      const leaving = departure(8, from, t, way, true)
      if (leaving === 'gone') break
      expect(leaving.at).toEqual(from)
      expect(leaving.walking).toBe(false)
      seen.add(leaving.alpha)
    }
    expect(seen.size).toBeGreaterThan(3)
    expect(departure(8, from, GUESTS_GONE_MS, way, true)).toBe('gone')
  })

  it('has every guest out before the couple start to walk', () => {
    expect(COUPLE_WALK_FROM).toBeGreaterThan(GUESTS_GONE_MS)
    expect(COUPLE_WALK_FROM + COUPLE_WALK_MS).toBeLessThan(MOMENT_MS.farewell)
  })
})

describe("the couple's stage on a wall", () => {
  afterEach(() => vi.useRealTimers())

  it('starts away, turns down what needs them, and takes the march-in', () => {
    const { model } = wall()
    expect(model.director.stage).toBe('away')
    for (const cue of ['rings', 'kiss', 'toast', 'cake', 'dance', 'bouquet', 'photo'] as const) {
      expect(model.press(cue), cue).toBe(false)
    }
    expect([model.press('finale'), model.press('farewell')]).toEqual([false, false])
    expect([model.director.moment, model.director.serial]).toEqual([null, 0])
    // the screen's own controls are its own
    expect([model.press('lights'), model.press('stop'), model.press('reset')]).toEqual([
      true,
      true,
      true,
    ])
    expect(model.press('march')).toBe(true)
    expect([model.director.stage, model.director.moment]).toEqual(['here', 'march'])
  })

  it('keeps what is picked on the way in for when they have arrived', () => {
    const { model } = wall()
    model.press('march')
    run(model, 2000)
    expect(model.press('cake')).toBe(true)
    expect(model.press('kiss')).toBe(true)
    expect(model.director.moment).toBe('march')
    run(model, MOMENT_MS.march)
    // the last one picked, after a breath
    expect(model.director.moment).toBe('kiss')
    run(model, MOMENT_MS.kiss + 3000)
    expect(model.director.moment).toBeNull()
  })

  it('drops what waited for the march-in when it is stopped', () => {
    const { model } = wall()
    model.press('march')
    model.press('cake')
    model.press('stop')
    run(model, MOMENT_MS.march + 3000)
    expect([model.director.moment, model.director.stage]).toEqual([null, 'here'])
  })

  it('sees everyone out, and then the couple', () => {
    const { model } = wall()
    model.press('march')
    run(model, MOMENT_MS.march)
    model.press('farewell')
    run(model, GUESTS_GONE_MS)
    // still on their way as far as the model knows: each is drawn where their own walk has got to
    expect([model.director.stage, here(model).length]).toEqual(['here', 6])
    run(model, MOMENT_MS.farewell - GUESTS_GONE_MS)
    expect([model.director.stage, model.director.moment, here(model)]).toEqual(['gone', null, []])
    expect(model.director.dark).toBe(true)
    expect(model.press('kiss')).toBe(false)
  })

  it('does not start the goodbye over when asked again', () => {
    const { model } = wall()
    model.press('march')
    run(model, MOMENT_MS.march)
    model.press('farewell')
    run(model, 5000)
    expect(model.press('farewell')).toBe(true)
    expect(model.director.elapsed).toBe(5000)
  })

  it('brings everyone back at once when the goodbye is stopped, or the stage reset', () => {
    for (const cue of ['stop', 'reset'] as const) {
      const { model } = wall()
      model.press('march')
      run(model, MOMENT_MS.march)
      model.press('farewell')
      run(model, 15_000)
      model.press(cue)
      expect(here(model)).toHaveLength(6)
      expect(model.director.stage).toBe(cue === 'stop' ? 'here' : 'away')
    }
    const { model } = wall()
    farewellOf(model)
    // once it has run its course a stop changes nothing
    model.press('stop')
    expect(here(model)).toEqual([])
    model.press('reset')
    expect([model.director.stage, here(model).length]).toEqual(['away', 6])
  })

  it('walks a guest back in from the arch when they press something afterwards', () => {
    const { model } = wall()
    farewellOf(model)
    model.apply({ type: 'action', guestId: 2, action: 'left' })
    const actor = model.actors.get(2)!
    expect([here(model), actor.position, actor.strolling]).toEqual([[2], doorSpot(2), true])
    // the press that brought them back is not also a step
    expect(actor.walkedTo).toBeNull()
    expect(actor.pointRemaining).toBeGreaterThan(0)
    model.apply({ type: 'action', guestId: 5, action: 'say_hi' })
    expect([here(model), model.actors.get(5)!.hiRemaining > 0]).toEqual([[2, 5], true])
    // the couple stay gone
    expect(model.director.stage).toBe('gone')
  })

  it('walks a guest back in for a message, a new look, or a first visit; never an extra', () => {
    const { model } = wall()
    farewellOf(model)
    const message = { id: 1, guestId: 3, publicText: 'Bye!', createdAt: 1 }
    model.apply({ type: 'message_added', message })
    model.apply({ type: 'guest_updated', guest: guest(4) })
    model.apply({ type: 'guest_joined', guest: guest(7) })
    model.apply({ type: 'guest_joined', guest: guest(8, '') })
    expect(here(model)).toEqual([3, 4, 7])
    model.tick(100)
    expect(model.bubbles.visible.map((b) => b.guestId)).toEqual([3])
    expect(model.welcomed?.guest.id).toBe(7)
  })

  /** A note from guest `guestId`, written `ago` ms before now. */
  const note = (guestId: number, ago = 0) => ({
    id: guestId,
    guestId,
    publicText: 'Bye!',
    createdAt: Date.now() - ago,
  })
  const speaking = (model: WallModel) => model.bubbles.visible.map((b) => b.guestId)

  it('has whoever wrote since the goodbye there to say it, and nobody who wrote before it', () => {
    vi.useFakeTimers()
    const { model } = wall()
    farewellOf(model)
    vi.advanceTimersByTime(60_000)
    // by the server's clock, which need not agree with the screen's
    const now = 5_000_000
    const written = (guestId: number, ago: number) => ({ ...note(guestId), createdAt: now - ago })
    model.apply({ ...snapshot(6), now, messages: [written(3, 30_000), written(5, 90_000)] })
    expect(here(model)).toEqual([3])
    model.tick(100)
    expect(speaking(model)).toEqual([3])
  })

  it('has there whoever wrote since the goodbye, as opened or refreshed after it', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2027, 0, 2, 20, 0))
    const layout = layoutWorld(12, 1512, 982)
    const model = new WallModel(() => 0.5, false, 'away')
    model.setFloor(floorSpots(layout), frontRow(layout), walls(layout), aisle(layout))
    // by the server's clock, which need not agree with the screen's
    const now = 5_000_000
    const written = (guestId: number, ago: number) => ({ ...note(guestId), createdAt: now - ago })
    const recent: [GuestbookPlayedCue, number][] = [
      ['march', 3_600_000],
      ['farewell', 60_000],
    ]
    model.apply({ ...snapshot(6, recent), now, messages: [written(3, 30_000), written(5, 90_000)] })
    expect([model.director.stage, here(model)]).toEqual(['gone', [3]])
    model.tick(100)
    expect(speaking(model)).toEqual([3])
  })

  it('leaves a writer gone when an old message of theirs is put back up', () => {
    vi.useFakeTimers()
    const { model } = wall()
    // the server's clock, an hour ahead of the screen's
    const server = () => Date.now() + 3_600_000
    model.apply({ ...snapshot(6), now: server() })
    farewellOf(model)
    vi.advanceTimersByTime(60_000)
    const written = (guestId: number, ago: number) => ({
      ...note(guestId),
      createdAt: server() - ago,
    })
    // written before they left, hidden, and put back up now
    model.apply({ type: 'message_added', message: written(3, 600_000) })
    expect(here(model)).toEqual([])
    model.apply({ type: 'message_added', message: written(4, 1000) })
    expect(here(model)).toEqual([4])
  })

  it('starts the next day fresh though a moment was left playing as the screen was put aside', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2027, 0, 2, 23, 0))
    const { model } = wall()
    model.press('march')
    run(model, MOMENT_MS.march)
    model.press('farewell')
    model.tick(100)
    // hidden all night: no frames, so the goodbye never ran out
    vi.setSystemTime(new Date(2027, 0, 3, 9, 0))
    model.turnOver()
    expect([model.director.moment, model.director.stage]).toEqual([null, 'away'])
    model.press('march')
    run(model, MOMENT_MS.march)
    model.turnOver()
    expect(model.director.stage).toBe('here')
  })

  it('sorts them the same way when the goodbye itself came while it was cut off', () => {
    for (const ago of [40_000, 5000]) {
      const { model } = wall()
      model.press('march')
      run(model, MOMENT_MS.march)
      model.apply({ ...snapshot(6), messages: [note(3, 1000), note(5, 100_000)] })
      model.restore([{ cue: 'farewell', ago }], Date.now(), 120_000)
      run(model, Math.max(0, MOMENT_MS.farewell - ago) + 100)
      expect([model.director.stage, here(model)]).toEqual(['gone', [3]])
      expect(speaking(model)).toEqual([3])
    }
  })

  it('keeps everyone on their way when a drop outlasts a goodbye pressed here', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2027, 0, 2, 20, 0))
    // rehearsed in the morning, and the whole room joined after it
    const rehearsal: [GuestbookPlayedCue, number][] = [
      ['march', 7_200_000],
      ['farewell', 7_100_000],
      ['reset', 7_000_000],
    ]
    const everyone = [1, 2, 3, 4, 5, 6]
    const { model } = wall(6, rehearsal, everyone)
    model.press('march')
    run(model, MOMENT_MS.march)
    model.press('farewell')
    run(model, 3000)
    const recent = rehearsal.map(([cue, ago]) => ({ cue, ago }))
    model.apply({ ...snapshot(6), recent, newcomers: everyone })
    model.restore(recent, Date.now(), 3000, everyone)
    expect(here(model)).toEqual(everyone)
    run(model, MOMENT_MS.farewell)
    expect([model.director.stage, here(model)]).toEqual(['gone', []])
    // nor after it is over
    model.restore(recent, Date.now(), 40_000, everyone)
    expect(here(model)).toEqual([])
  })

  it('sends home again whoever had come back from an earlier goodbye', () => {
    const { model } = wall()
    farewellOf(model)
    model.apply({ type: 'message_added', message: note(2) })
    model.press('reset')
    model.press('march')
    run(model, MOMENT_MS.march)
    expect(speaking(model)).toEqual([2])
    // the next one was said elsewhere while this screen was cut off, and is over by now
    model.restore([{ cue: 'farewell', ago: 40_000 }], Date.now(), 60_000)
    expect([model.director.stage, here(model), speaking(model)]).toEqual(['gone', [], []])
  })

  it('lets a guest still in the room wave as they go, and do nothing else', () => {
    const { model } = wall()
    model.press('march')
    run(model, MOMENT_MS.march)
    model.press('farewell')
    run(model, 3000)
    for (const action of ['say_hi', 'left', 'jump'] as const) {
      model.apply({ type: 'action', guestId: 2, action })
    }
    const actor = model.actors.get(2)!
    expect([actor.hiRemaining, actor.walkedTo, actor.hopRemaining]).toEqual([HI_MS, null, 0])
  })

  it('takes no steps while the room empties, and lets the late in only when it has', () => {
    const { model } = wall()
    model.press('march')
    run(model, MOMENT_MS.march)
    model.press('farewell')
    run(model, 3000)
    model.apply({ type: 'action', guestId: 2, action: 'left' })
    model.apply({ type: 'action', guestId: 2, action: 'jump' })
    expect([model.actors.get(2)!.walkedTo, model.actors.get(2)!.hopRemaining]).toEqual([null, 0])
    model.apply({ type: 'guest_joined', guest: guest(9) })
    expect([model.present(9), model.welcomed]).toEqual([false, null])
    // asking for their message to be said again brings them back afterwards
    model.apply({ type: 'action', guestId: 4, action: 'say_greeting' })
    run(model, MOMENT_MS.farewell - 3000)
    expect(here(model)).toEqual([4, 9])
    // and whoever joined is greeted at the arch, as any newcomer is
    expect(model.welcomed?.guest.id).toBe(9)
  })

  it('gets on the way in again with everyone, at a new march-in', () => {
    const { model } = wall()
    farewellOf(model)
    expect(model.press('march')).toBe(true)
    expect([model.director.stage, here(model).length]).toEqual(['here', 6])
  })

  it('starts the next day with the couple away, however the last one ended', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2027, 0, 2, 20, 0))
    const { model } = wall()
    farewellOf(model)
    vi.setSystemTime(new Date(2027, 0, 3, 3, 59))
    model.turnOver()
    expect(model.director.stage).toBe('gone')
    vi.setSystemTime(new Date(2027, 0, 3, 4, 0))
    model.turnOver()
    expect([model.director.stage, model.director.resets, here(model).length]).toEqual([
      'away',
      0,
      6,
    ])
  })
})

describe('a screen opened part way through the day', () => {
  afterEach(() => vi.useRealTimers())
  const open = (recent: [GuestbookPlayedCue, number][], newcomers?: number[]) => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2027, 0, 2, 20, 0))
    return wall(6, recent, newcomers).model
  }
  const hour = 3_600_000

  it('is away until someone has marched in', () => {
    expect(open([]).director.stage).toBe('away')
  })

  it('has the couple there once they have marched in', () => {
    expect(open([['march', hour]]).director.stage).toBe('here')
  })

  it('has them there after any other moment, and away again after a reset', () => {
    expect(open([['toast', hour]]).director.stage).toBe('here')
    expect(
      open([
        ['march', hour],
        ['reset', 1000],
      ]).director.stage,
    ).toBe('away')
  })

  it('takes a goodbye up where it has got to', () => {
    const model = open([
      ['march', hour],
      ['farewell', 10_000],
    ])
    expect([model.director.moment, model.director.elapsed]).toEqual(['farewell', 10_000])
    // taken up, not played anew: nothing to report back
    expect(model.director.serial).toBe(0)
    run(model, MOMENT_MS.farewell - 10_000)
    expect([model.director.stage, here(model)]).toEqual(['gone', []])
  })

  it('is over if the goodbye ran its course, and not if it was stopped', () => {
    const done = open([
      ['march', hour],
      ['farewell', hour / 2],
      ['stop', 1000],
    ])
    expect([done.director.stage, here(done), done.director.dusk]).toEqual(['gone', [], 1])
    const cut = open([
      ['farewell', hour],
      ['stop', hour - 5000],
    ])
    expect([cut.director.stage, cut.director.moment]).toEqual(['here', null])
  })

  it('has in the room whoever joined after the goodbye: they were not there to leave', () => {
    const model = open(
      [
        ['march', hour],
        ['farewell', hour / 2],
      ],
      [5, 6],
    )
    expect([model.director.stage, here(model)]).toEqual(['gone', [5, 6]])
    // and they come in by the arch
    expect(model.actors.get(5)!.position).toEqual(doorSpot(5))
  })

  it('lets them in after a goodbye that is still playing', () => {
    const model = open(
      [
        ['march', hour],
        ['farewell', 10_000],
      ],
      [6],
    )
    expect([model.present(6), here(model)]).toEqual([false, [1, 2, 3, 4, 5]])
    run(model, MOMENT_MS.farewell - 10_000)
    expect(here(model)).toEqual([6])
  })

  it('leaves the day before out of it', () => {
    expect(open([['march', 17 * hour]]).director.stage).toBe('away')
  })

  it('catches up on what it missed while it was cut off, and keeps the rest', () => {
    const model = open([['march', hour]])
    model.press('cake')
    // nothing new: the cake goes on
    model.restore([{ cue: 'march', ago: hour }], Date.now(), 60_000)
    expect([model.director.stage, model.director.moment]).toEqual(['here', 'cake'])
    model.restore([{ cue: 'reset', ago: 5000 }], Date.now(), 60_000)
    expect([model.director.stage, model.director.moment]).toEqual(['away', null])
    model.restore([{ cue: 'march', ago: 2000 }], Date.now(), 60_000)
    expect(model.director.stage).toBe('here')
    // a goodbye said elsewhere and stopped there
    model.press('farewell')
    run(model, 5000)
    model.restore([{ cue: 'stop', ago: 1000 }], Date.now(), 60_000)
    expect([model.director.stage, model.director.moment, here(model).length]).toEqual([
      'here',
      null,
      6,
    ])
  })
})
