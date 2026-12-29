import { describe, expect, it } from 'vitest'
import { BUBBLE_MS, MOMENT_MS } from '@/constants/Guestbook'
import type { GuestbookReplay, GuestbookWallServerMessage } from '@/interfaces/Guestbook.model'
import { character, EVERYONE } from '../cast'
import {
  BETWEEN_ARRIVALS_MS,
  BETWEEN_MESSAGES_MS,
  buildTimeline,
  busiestDay,
  createPlayer,
  dayOf,
  momentsOf,
  notesOfDay,
  notesOut,
  QUIET_MS,
  replayDays,
  timeAt,
} from '../replay'
import { isExtra, WallModel } from '../wallModel'
import { aisle, floorSpots, frontRow, layoutWorld, walls } from '../world'

/** A time on the wedding day, or `days` after it, in the screen's own time zone. */
const at = (hour: number, minute = 0, second = 0, days = 0) =>
  new Date(2027, 5, 12 + days, hour, minute, second).getTime()
const avatar = character(EVERYONE[0]!)
const guest = (id: number, createdAt: number, nickname = `Guest ${id}`) => ({
  id,
  nickname,
  avatar,
  createdAt,
})
const message = (id: number, guestId: number, createdAt: number) => ({
  id,
  guestId,
  publicText: `Message ${id}`,
  createdAt,
})
const moment = (cue: string, createdAt: number, catcherId: number | null = null) =>
  ({ cue, createdAt, catcherId }) as GuestbookReplay['moments'][number]

const day: GuestbookReplay = {
  title: 'Mei & Jun',
  tableCount: 4,
  guests: [
    // tried out the week before, and an extra set out on the morning after
    guest(1, at(12, 0, 0, -7)),
    guest(2, at(17, 0)),
    guest(3, at(17, 0, 1)),
    guest(9, at(9, 0, 0, 1), ''),
  ],
  messages: [
    message(1, 1, at(12, 0, 0, -7)),
    message(2, 2, at(17, 30)),
    message(3, 3, at(17, 30)),
    message(4, 2, at(1, 30, 0, 1)),
  ],
  moments: [
    // a rehearsal, cleared away before the guests came
    moment('march', at(16, 0)),
    moment('reset', at(16, 1)),
    moment('march', at(18, 0)),
    moment('cake', at(18, 0, 5)),
    moment('bouquet', at(20, 0), 3),
    moment('lights_on', at(20, 0, 30)),
  ],
}
const wedding = dayOf(at(17, 0))

describe('a day of the guestbook', () => {
  it('runs until 4 in the morning', () => {
    expect(dayOf(at(3, 59, 0, 1))).toBe(wedding)
    expect(dayOf(at(4, 0, 0, 1))).not.toBe(wedding)
  })

  it('is offered for each day with arrivals or messages, the busiest first chosen', () => {
    const days = replayDays(day)
    expect(days.map((d) => [d.day, d.count])).toEqual([
      [dayOf(at(12, 0, 0, -7)), 2],
      [wedding, 5],
    ])
    expect(busiestDay(days)).toBe(wedding)
  })

  it('starts from what the screen showed before it, extras and all', () => {
    const { snapshot } = buildTimeline(day, wedding)
    expect(snapshot).toMatchObject({ type: 'snapshot', title: 'Mei & Jun', tableCount: 4 })
    if (snapshot.type !== 'snapshot') return
    expect(snapshot.guests.map((g) => g.id)).toEqual([1, 9])
    expect(snapshot.messages.map((m) => m.id)).toEqual([1])
  })

  it('leaves out what was tried and reset before anyone was there', () => {
    const { events } = buildTimeline(day, wedding)
    expect(events.map((e) => (e.kind === 'moment' ? e.cue : e.kind))).toEqual([
      'join',
      'join',
      'message',
      'message',
      'march',
      'cake',
      'bouquet',
      'lights_on',
      'message',
    ])
  })

  it('keeps a march-in played before anyone came, and the couple with it', () => {
    const early = {
      ...day,
      moments: [
        moment('lights_on', at(15, 0)),
        moment('march', at(15, 30)),
        moment('reset', at(15, 40)),
        moment('march', at(16, 0)),
        moment('kiss', at(18, 0)),
      ],
    }
    const timeline = buildTimeline(early, wedding)
    // the lights as they were left, but nothing else of what the reset cleared
    expect(timeline.events.flatMap((e) => (e.kind === 'moment' ? [e.cue] : []))).toEqual([
      'lights_on',
      'march',
      'kiss',
    ])
    const march = momentsOf(timeline)[0]!
    const model = new WallModel(() => 0.5, true, 'away')
    const player = createPlayer(timeline)
    player.start(model, (m) => model.apply(m))
    // long over, with the guests in: the couple are still on the stage
    player.seek(march.at + MOMENT_MS.march + 2000)
    expect([model.director.stage, model.director.moment]).toEqual(['here', null])
    expect(model.director.evening).toBe(true)
  })

  it('cuts the quiet short, but never a moment, and lets each one have its say', () => {
    const { events, duration } = buildTimeline(day, wedding)
    const [may, jun, first, second, march, cake, bouquet, lights, last] = events.map((e) => e.at)
    // one by one, though they came a second apart, and two messages at once
    expect(jun! - may!).toBeGreaterThanOrEqual(BETWEEN_ARRIVALS_MS)
    expect(second! - first!).toBe(BETWEEN_MESSAGES_MS)
    // half an hour of nothing
    expect(march! - second!).toBe(QUIET_MS)
    // 5 s into the march, as it was
    expect(cake! - march!).toBe(5000)
    // the cake is cut to the end before the flowers, hours later
    expect(bouquet! - cake!).toBe(MOMENT_MS.cake)
    // the lights wait for the throw to be over, and the rest of the night is one short pause
    expect(lights! - bouquet!).toBe(MOMENT_MS.bouquet)
    expect(last! - lights!).toBe(QUIET_MS)
    expect(duration).toBeGreaterThan(last!)
  })

  it('tells the time of day as it goes', () => {
    const timeline = buildTimeline(day, wedding)
    const march = timeline.events.find((e) => e.kind === 'moment')!
    expect(timeAt(timeline, 0)).toBeLessThan(at(17, 0))
    expect(timeAt(timeline, march.at)).toBe(at(18, 0))
    expect(timeAt(timeline, march.at + 1000)).toBe(at(18, 0, 1))
    // never past what comes next
    expect(timeAt(timeline, timeline.duration)).toBeGreaterThanOrEqual(at(1, 30, 0, 1))
  })

  it('plays it all into the screen as it happened', () => {
    const timeline = buildTimeline(day, wedding)
    const model = new WallModel(Math.random, true)
    const heard: GuestbookWallServerMessage[] = []
    const player = createPlayer(timeline)
    player.start(model, (m) => {
      heard.push(m)
      model.apply(m)
    })
    expect([...model.actors.keys()]).toEqual([1, 9])

    const upTo = (when: number) => player.advance(when - player.advance(0))
    const [, , , , march, , bouquet, lights] = timeline.events
    upTo(march!.at)
    expect([...model.actors.keys()]).toEqual([1, 9, 2, 3])
    expect([...model.messages.keys()]).toEqual([1, 2, 3])
    expect(model.director.moment).toBe('march')
    upTo(bouquet!.at)
    expect([model.director.moment, model.director.catcher]).toEqual(['bouquet', 3])
    upTo(lights!.at)
    expect(model.director.evening).toBe(true)
    // past the end only while the last note, kept waiting by the one before it, has its time
    const end = upTo(Infinity)
    expect(end).toBeGreaterThanOrEqual(timeline.duration)
    expect(end).toBeLessThan(timeline.duration + BUBBLE_MS)
    expect(player.over).toBe(true)
    expect(heard.map((m) => m.type)).toEqual([
      'snapshot',
      'guest_joined',
      'guest_joined',
      'message_added',
      'message_added',
      'message_added',
    ])
  })

  it('gives the flowers to nobody where whoever caught them has since been removed', () => {
    const moments = [moment('march', at(18, 0)), moment('bouquet', at(18, 5), null)]
    const timeline = buildTimeline({ ...day, moments }, wedding)
    const model = new WallModel(Math.random, true)
    const player = createPlayer(timeline)
    player.start(model, (m) => model.apply(m))
    const bouquet = momentsOf(timeline).find((one) => one.cue === 'bouquet')!
    player.advance(bouquet.at)
    expect([model.director.moment, model.director.catcher]).toEqual(['bouquet', null])
  })

  it('does not end while a note is still waiting its turn', () => {
    // three at once from one guest: each waits for the one before to come down
    const chatty = {
      ...day,
      guests: [guest(2, at(17, 0))],
      messages: [1, 2, 3].map((id) => message(id, 2, at(17, 30, id))),
      moments: [],
    }
    const timeline = buildTimeline(chatty, wedding)
    const model = new WallModel()
    const player = createPlayer(timeline)
    player.start(model, (m) => model.apply(m))
    const up = () => model.bubbles.visible.map((b) => b.messageId)

    expect(player.advance(timeline.duration)).toBe(timeline.duration)
    expect(player.over).toBe(false)
    expect(up()).not.toContain(3)
    const seen = new Set<number>()
    let end = timeline.duration
    for (let i = 0; i < 1000 && !player.over; i++) {
      end = player.advance(100)
      up().forEach((id) => seen.add(id))
    }
    expect(seen).toContain(3)
    expect(player.over).toBe(true)
    // the third had its whole time, and then the replay stopped
    expect(end).toBeGreaterThan(timeline.duration + BUBBLE_MS)
    expect(player.advance(5000)).toBe(end)
  })

  it('stops a moment where it was stopped', () => {
    const stopped = {
      ...day,
      moments: [moment('march', at(18, 0)), moment('stop', at(18, 0, 7))],
    }
    const timeline = buildTimeline(stopped, wedding)
    const [march, stop] = timeline.events.filter((e) => e.kind === 'moment')
    expect(stop!.at - march!.at).toBe(7000)
    const model = new WallModel()
    const player = createPlayer(timeline)
    player.start(model, (m) => model.apply(m))
    player.advance(stop!.at - 50)
    expect(model.director.moment).toBe('march')
    player.advance(50)
    expect(model.director.moment).toBeNull()
  })

  it('has the stage as it was: away, then the couple, then everyone gone, and away again', () => {
    const whole = {
      ...day,
      moments: [
        moment('march', at(18, 0)),
        moment('farewell', at(21, 0)),
        moment('reset', at(22, 0)),
      ],
    }
    const timeline = buildTimeline(whole, wedding)
    const [march, farewell, reset] = timeline.events.filter((e) => e.kind === 'moment')
    // the goodbye is marked like any moment, the reset is not
    expect(momentsOf(timeline).map((m) => m.cue)).toEqual(['march', 'farewell'])
    // what came after the goodbye waits for its end
    expect(reset!.at).toBeGreaterThanOrEqual(farewell!.at + MOMENT_MS.farewell)

    const stageAt = (position: number) => {
      const model = new WallModel(() => 0.5, true, 'away')
      const player = createPlayer(timeline)
      player.start(model, (m) => model.apply(m))
      player.seek(position)
      const here = [...model.actors.keys()].filter((id) => model.present(id))
      return [model.director.stage, model.director.moment, here.length === model.actors.size]
    }
    expect(stageAt(march!.at - 50)).toEqual(['away', null, true])
    expect(stageAt(march!.at + 1000)).toEqual(['here', 'march', true])
    expect(stageAt(farewell!.at + 5000)).toEqual(['here', 'farewell', true])
    expect(stageAt(reset!.at - 50)).toEqual(['gone', null, false])
    expect(stageAt(reset!.at + 50)).toEqual(['away', null, true])
  })

  it('still shows a moment kept from a day nobody marched in', () => {
    const timeline = buildTimeline({ ...day, moments: [moment('cake', at(18, 0))] }, wedding)
    const model = new WallModel(() => 0.5, true, 'away')
    const player = createPlayer(timeline)
    player.start(model, (m) => model.apply(m))
    player.seek(momentsOf(timeline)[0]!.at + 1000)
    expect([model.director.stage, model.director.moment]).toEqual(['here', 'cake'])
  })

  it('has nothing to offer before anyone has come', () => {
    expect(replayDays({ ...day, guests: [guest(9, at(9, 0), '')], messages: [] })).toEqual([])
  })
})

describe('the secret notes beside a replay', () => {
  const note = (id: number, createdAt: number) => ({
    id,
    guestId: 2,
    nickname: 'Guest 2',
    text: `Note ${id}`,
    createdAt,
  })
  const written = [
    note(3, at(17, 45)),
    note(1, at(16, 0)),
    note(2, at(17, 30)),
    note(4, at(2, 0, 0, 1)),
    // the week before, and after 4 the next morning
    note(5, at(12, 0, 0, -7)),
    note(6, at(5, 0, 0, 1)),
  ]
  const own = notesOfDay(written, wedding)
  const timeline = buildTimeline(day, wedding)
  const out = (position: number, over = false) => notesOut(own, timeline, position, over)
  const atEvent = (time: number) => timeline.events.find((e) => e.time === time)!.at

  it('are those written on the day played, oldest first', () => {
    expect(timeline.day).toBe(wedding)
    expect(own.map((n) => n.id)).toEqual([1, 2, 3, 4])
  })

  it('come out as the replay’s clock reaches when each was written', () => {
    // written before anyone came in: there from the start
    expect(out(0)).toBe(1)
    const vows = atEvent(at(17, 30))
    expect(out(vows - 1)).toBe(1)
    expect(out(vows)).toBe(2)
    // a quiet stretch is cut short, so its note waits for what came after it
    const march = atEvent(at(18, 0))
    expect(out(march - 1)).toBe(2)
    expect(out(march)).toBe(3)
  })

  it('are all out once it is over, those written after the last of it too', () => {
    expect(out(timeline.duration)).toBe(3)
    expect(out(timeline.duration, true)).toBe(4)
  })

  it('leave the pacing of the replay as it was', () => {
    const player = createPlayer(timeline)
    player.start(new WallModel(), () => {})
    const before = structuredClone(timeline)
    notesOut(own, timeline, player.advance(20_000), false)
    expect(timeline).toEqual(before)
  })
})

describe('the moments a replay can be taken to', () => {
  it('are those the day played, by when, without the lights or a stop', () => {
    const timeline = buildTimeline(
      {
        ...day,
        moments: [...day.moments, moment('stop', at(20, 1)), moment('confetti', at(20, 2))],
      },
      wedding,
    )
    const listed = momentsOf(timeline)
    expect(listed.map(({ cue, time }) => [cue, time])).toEqual([
      ['march', at(18, 0)],
      ['cake', at(18, 0, 5)],
      ['bouquet', at(20, 0)],
    ])
    // each where it happens in the replay
    for (const one of listed) {
      expect(timeline.events.find((e) => e.time === one.time)!.at).toBe(one.at)
    }
  })

  it('are none on a day without any', () => {
    expect(momentsOf(buildTimeline({ ...day, moments: [] }, wedding))).toEqual([])
  })
})

describe('taking a replay to another time', () => {
  const timeline = buildTimeline(day, wedding)
  const [, , , , march, cake, bouquet, lights] = timeline.events
  const layout = layoutWorld(day.tableCount, 1280, 720)
  const screen = () => {
    const model = new WallModel()
    model.setFloor(floorSpots(layout), frontRow(layout), walls(layout), aisle(layout))
    return model
  }
  const replayed = () => {
    const player = createPlayer(timeline)
    const onto = (model: WallModel) => {
      player.start(model, (m) => model.apply(m))
      return model
    }
    return { player, onto }
  }
  /** Played up to there as the screen does it, a frame at a time. */
  const playedTo = (to: number) => {
    const { player, onto } = replayed()
    const model = onto(screen())
    while (player.advance(0) < to) player.advance(Math.min(33, to - player.advance(0)))
    return model
  }
  const picture = ({ actors, director, messages, bubbles, welcomed }: WallModel) => ({
    there: [...actors.values()].map((a) => [a.guest.id, a.slot]),
    messages: [...messages.keys()],
    up: bubbles.visible.map((b) => b.messageId),
    welcomed: welcomed?.guest.id,
    moment: director.moment,
    catcher: director.catcher,
    evening: director.evening,
  })
  /** The same, but for what the length of a frame may move by. */
  const expectAlike = (model: WallModel, other: WallModel) => {
    expect(picture(model)).toEqual(picture(other))
    expect(Math.abs(model.director.elapsed - other.director.elapsed)).toBeLessThanOrEqual(100)
    expect(model.director.dusk).toBeCloseTo(other.director.dusk, 0)
    for (const { guest, position } of model.actors.values()) {
      // an extra strolls as the dice fall
      if (isExtra(guest)) continue
      const there = other.actors.get(guest.id)!.position
      expect(Math.abs(position.x - there.x)).toBeLessThan(0.03)
      expect(Math.abs(position.y - there.y)).toBeLessThan(0.03)
    }
  }
  const stops = [march!.at + 3000, cake!.at + 4000, bouquet!.at + 5000, lights!.at + 1000]

  it('gives, jumped onwards, what playing to there gives', () => {
    const { player, onto } = replayed()
    const model = onto(screen())
    for (const to of stops) {
      player.seek(to)
      expect(player.advance(0)).toBe(to)
      expectAlike(model, playedTo(to))
    }
    // and it plays on from there
    player.advance(1000)
    expectAlike(model, playedTo(stops.at(-1)! + 1000))
  })

  it('gives, taken back, what playing to there gives, with nothing left of what came after', () => {
    const { player, onto } = replayed()
    const first = onto(screen())
    player.seek(timeline.duration)
    expect(first.director.evening).toBe(true)
    for (const to of [...stops].reverse()) {
      const again = onto(screen())
      player.seek(to)
      expectAlike(again, playedTo(to))
    }
    const back = onto(screen())
    player.seek(march!.at + 3000)
    expect([...back.actors.keys()]).toEqual([1, 9, 2, 3])
    expect(back.director.evening).toBe(false)
    player.advance(cake!.at - march!.at - 3000)
    expect(back.director.moment).toBe('cake')
  })

  it('lands on a moment with it just begun', () => {
    for (const { cue, at: start } of momentsOf(timeline)) {
      const { player, onto } = replayed()
      const model = onto(screen())
      player.seek(start)
      expect(model.director.moment).toBe(cue)
      expect(model.director.elapsed).toBeLessThanOrEqual(100)
    }
  })

  it('goes only onwards on the same model', () => {
    const { player, onto } = replayed()
    const model = onto(screen())
    player.seek(cake!.at)
    player.seek(march!.at)
    expect(player.advance(0)).toBe(cake!.at)
    expect(model.director.moment).toBe('cake')
  })
})
