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
  QUIET_MS,
  replayDays,
  timeAt,
} from '../replay'
import { WallModel } from '../wallModel'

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
    moment('march', at(16, 0)),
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

  it('leaves out what was tried before anyone was there', () => {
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

  it('has nothing to offer before anyone has come', () => {
    expect(replayDays({ ...day, guests: [guest(9, at(9, 0), '')], messages: [] })).toEqual([])
  })
})
