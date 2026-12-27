import { describe, expect, it } from 'vitest'
import { HOP_MS, MOMENT_MS } from '@/constants/Guestbook'
import { bubbleProgress } from '../bubbles'
import { character } from '../cast'
import { MARCH_FROM } from '../moments'
import { WallModel, type WallActor } from '../wallModel'
import { aisle, floorSpots, frontRow, inside, layoutWorld, stepsApart, walls } from '../world'

const guest = (id: number) => ({
  id,
  nickname: `g${id}`,
  avatar: character('girl', () => 0),
})
const message = (id: number, guestId: number) => ({
  id,
  guestId,
  publicText: `m${id}`,
  createdAt: id,
})
const state = { title: 'T', tableCount: 2, isOpen: true, isPaused: false }

const SPOTS = [
  { x: 0.2, y: 0.3 },
  { x: 0.8, y: 0.3 },
  { x: 0.5, y: 0.6 },
]

function loaded() {
  const model = new WallModel()
  model.setFloor(SPOTS, 0.1)
  model.apply({ type: 'snapshot', ...state, guests: [guest(1), guest(2)], messages: [] })
  return model
}

describe('while the couple walk in', () => {
  /** A wall this size with this many guests, a dozen of them standing on the carpet. */
  function party(width: number, height: number, count = 60) {
    const layout = layoutWorld(12, width, height)
    const model = new WallModel()
    model.setFloor(floorSpots(layout), frontRow(layout), walls(layout), aisle(layout))
    const guests = Array.from({ length: count }, (_, i) => guest(i + 1))
    model.apply({ type: 'snapshot', ...state, guests, messages: [] })
    for (let id = 1; id <= 12; id++) {
      model.actors.get(id)!.walkedTo = { x: 0.47 + id * 0.005, y: id * 0.08 }
    }
    model.tick(2000)
    const carpet = aisle(layout)
    // standing right at its edge is beside it
    const inner = { ...carpet, x: carpet.x + 0.002, width: carpet.width - 0.004 }
    const onIt = () => [...model.actors.values()].filter((actor) => inside(actor.position, inner))
    return { model, onIt }
  }
  const play = (model: WallModel, ms: number) => {
    for (let t = 0; t < ms; t += 50) model.tick(50)
  }

  it.each([
    [1512, 982],
    [1080, 1920],
    [2560, 720],
    [1920, 384],
    [320, 568],
  ])('leaves the carpet to them, whatever anyone presses (%i×%i)', (width, height) => {
    const { model, onIt } = party(width, height)
    expect(onIt().length).toBeGreaterThan(0)
    // these are still walking in when the march begins
    for (let id = 101; id <= 110; id++) model.apply({ type: 'guest_joined', guest: guest(id) })
    model.apply({ type: 'cue', cue: 'march' })
    play(model, MARCH_FROM)
    const steps = ['left', 'right', 'up', 'down'] as const
    let random = 7
    for (let t = MARCH_FROM; t < MOMENT_MS.march - 50; t += 50) {
      for (const { guest: who } of model.actors.values()) {
        random = (random * 48271) % 2147483647
        // most of them hold an arrow towards the other side
        const across = steps[who.id % 2]
        const action = random % 3 ? across : steps[random % 4]
        model.apply({ type: 'action', guestId: who.id, action })
      }
      if (t % 1000 === 0) model.apply({ type: 'guest_joined', guest: guest(1000 + t) })
      model.tick(50)
      expect(
        onIt().map(({ guest: who }) => who.id),
        `at ${t}`,
      ).toEqual([])
    }
  })

  it('has whoever joins then in their place at once, and greets them all the same', () => {
    const { model } = party(1512, 982)
    model.apply({ type: 'cue', cue: 'march' })
    play(model, 5000)
    model.apply({ type: 'guest_joined', guest: guest(99) })
    const actor = model.actors.get(99)!
    expect([actor.strolling, actor.position]).toEqual([false, model.target(actor)])
    model.tick(50)
    expect(model.welcomed?.guest.id).toBe(99)
  })

  // they all stood within a few steps, and would hide one another if sent to its edge
  it.each([
    [1512, 982, 60],
    [1080, 1920, 60],
    [1920, 1080, 200],
    [320, 568, 60],
  ])(
    'has whoever was on it go where they can be seen (%i×%i, %i guests)',
    (width, height, count) => {
      const { model, onIt } = party(width, height, count)
      const moved = onIt()
      expect(moved.length).toBeGreaterThan(5)
      model.apply({ type: 'cue', cue: 'march' })
      play(model, MARCH_FROM)
      // at least as far from anyone as people are who never moved
      const room = (actor: WallActor) =>
        Math.min(
          ...[...model.actors.values()]
            .filter((other) => other !== actor)
            .map((other) => stepsApart(actor.position, other.position)),
        )
      const usual = Math.min(
        ...[...model.actors.values()].filter((a) => !moved.includes(a)).map(room),
      )
      for (const actor of moved) {
        expect(room(actor), `guest ${actor.guest.id}`).toBeGreaterThan(Math.min(1.4, usual * 0.9))
        // with an arrow to find themselves by
        expect(actor.pointRemaining).toBeGreaterThan(0)
      }
    },
  )

  it('gives the carpet back afterwards', () => {
    const { model, onIt } = party(1512, 982)
    model.apply({ type: 'cue', cue: 'march' })
    play(model, MOMENT_MS.march)
    expect([model.director.moment, onIt()]).toEqual([null, []])
    // nobody was sent far, and they can walk straight back
    const way = model.actors.get(1)!.position.x < 0.5 ? 'right' : 'left'
    for (let i = 0; i < 6 && !onIt().length; i++) {
      model.apply({ type: 'action', guestId: 1, action: way })
      play(model, 1000)
    }
    expect(onIt().map(({ guest: who }) => who.id)).toEqual([1])
  })
})

describe('WallModel', () => {
  it('plays what the couple send, even while messages are paused', () => {
    const model = loaded()
    model.apply({ type: 'event_updated', ...state, isPaused: true })
    model.apply({ type: 'cue', cue: 'cake' })
    model.tick(500)
    expect([model.director.moment, model.director.elapsed]).toEqual(['cake', 500])
    model.apply({ type: 'cue', cue: 'stop' })
    expect(model.director.moment).toBeNull()
  })

  it('holds the notes, and their time, while the photo is taken', () => {
    const model = loaded()
    model.apply({ type: 'message_added', message: message(1, 1) })
    model.tick(0)
    model.apply({ type: 'cue', cue: 'photo' })
    model.tick(4000)
    const left = model.bubbles.visible[0].remaining
    model.tick(5000)
    expect(model.bubbles.visible[0].remaining).toBe(left)
    model.tick(10_000)
    model.tick(1000)
    expect(model.bubbles.visible[0]?.remaining ?? 0).toBeLessThan(left)
  })

  it('gives each guest a standing place and ignores ids it does not know', () => {
    const model = loaded()
    expect([...model.actors.values()].map((a) => a.position)).toEqual(SPOTS.slice(0, 2))
    model.apply({ type: 'message_added', message: message(1, 99) })
    model.apply({ type: 'action', guestId: 99, action: 'up' })
    expect(model.messages.size).toBe(0)
  })

  it('shows new messages, greets with the newest and drops removed ones', () => {
    const model = loaded()
    model.apply({ type: 'message_added', message: message(1, 1) })
    model.apply({ type: 'message_added', message: message(2, 1) })
    model.tick(0)
    expect(model.bubbles.visible.map((b) => b.text)).toEqual(['m1'])
    model.apply({ type: 'message_removed', messageId: 2 })
    model.tick(10_000)
    model.apply({ type: 'action', guestId: 1, action: 'say_greeting' })
    model.tick(0)
    expect(model.bubbles.visible.map((b) => b.text)).toEqual(['m1'])
    model.apply({ type: 'guest_removed', guestId: 1 })
    expect(model.actors.has(1)).toBe(false)
    expect(model.messages.size).toBe(0)
    expect(model.bubbles.visible).toEqual([])
  })

  it('jumps on the spot, once: a second press in mid-air does not start it again', () => {
    const model = loaded()
    const actor = model.actors.get(1)!
    const before = actor.position
    const jump = () => model.apply({ type: 'action', guestId: 1, action: 'jump' })
    jump()
    expect(actor.hopRemaining).toBe(HOP_MS)
    model.tick(200)
    jump()
    expect(actor.hopRemaining).toBe(HOP_MS - 200)
    model.tick(HOP_MS)
    expect([actor.hopRemaining, actor.position, actor.walkedTo]).toEqual([0, before, null])
    jump()
    expect(actor.hopRemaining).toBe(HOP_MS)
  })

  it('does not jump while paused', () => {
    const model = loaded()
    model.apply({ type: 'event_updated', ...state, isPaused: true })
    model.apply({ type: 'action', guestId: 1, action: 'jump' })
    expect(model.actors.get(1)!.hopRemaining).toBe(0)
  })

  it('walks, and holds everything while paused', () => {
    const model = loaded()
    const before = model.actors.get(1)!.position.x
    model.apply({ type: 'action', guestId: 1, action: 'left' })
    model.tick(1000)
    expect(model.actors.get(1)!.position.x).toBeLessThan(before)

    model.apply({ type: 'event_updated', ...state, isPaused: true })
    model.apply({ type: 'action', guestId: 1, action: 'say_hi' })
    model.apply({ type: 'message_added', message: message(1, 1) })
    model.tick(20_000)
    expect(model.actors.get(1)!.hiRemaining).toBe(0)
    expect(model.bubbles.visible).toEqual([])
    model.apply({ type: 'event_updated', ...state })
    model.tick(1)
    expect(model.bubbles.visible).toHaveLength(1)
  })

  it('freezes a bubble countdown while paused', () => {
    const model = loaded()
    model.apply({ type: 'message_added', message: message(1, 1) })
    model.tick(0)
    model.tick(4000)
    const left = () => bubbleProgress(model.bubbles.visible[0].remaining)
    expect(left()).toBeCloseTo(0.6)
    model.apply({ type: 'event_updated', ...state, isPaused: true })
    model.tick(20_000)
    expect(left()).toBeCloseTo(0.6)
    model.apply({ type: 'event_updated', ...state })
    model.tick(1000)
    expect(left()).toBeCloseTo(0.5)
  })

  it('resyncs from a new snapshot: keeps positions, shows what was missed', () => {
    const model = loaded()
    model.apply({ type: 'action', guestId: 2, action: 'right' })
    const walkedTo = model.actors.get(2)!.walkedTo
    model.apply({ type: 'snapshot', ...state, guests: [guest(2)], messages: [message(5, 2)] })
    expect([...model.actors.keys()]).toEqual([2])
    expect(model.actors.get(2)!.walkedTo).toEqual(walkedTo)
    model.tick(0)
    expect(model.bubbles.visible.map((b) => b.messageId)).toEqual([5])
  })

  it('strolls a newcomer in from the entrance to their own place, but not while paused', () => {
    const model = loaded()
    model.apply({ type: 'guest_joined', guest: guest(3) })
    const actor = model.actors.get(3)!
    expect(actor.position.y).toBeGreaterThan(0.9)
    model.apply({ type: 'event_updated', ...state, isPaused: true })
    model.tick(10_000)
    expect(actor.position.y).toBeGreaterThan(0.9)
    model.apply({ type: 'event_updated', ...state })
    model.tick(500)
    expect(actor.strolling && actor.moving).toBe(true)
    expect(actor.position.y).toBeLessThan(0.9)
    for (let i = 0; i < 20; i++) model.tick(500)
    expect([actor.strolling, actor.position]).toEqual([false, SPOTS[2]])
  })

  it('lets a phone take over from the stroll, where it had got to', () => {
    const model = loaded()
    model.apply({ type: 'guest_joined', guest: guest(3) })
    model.tick(500)
    const actor = model.actors.get(3)!
    const { x, y } = actor.position
    model.apply({ type: 'action', guestId: 3, action: 'left' })
    expect(actor.strolling).toBe(false)
    expect(actor.walkedTo).toEqual({ x: x - 0.03, y })
  })

  it('gets every arrival to a place round the ponds, whatever the shape of the screen', () => {
    for (const [width, height] of [
      [3840, 960],
      [1920, 480],
      [2560, 960],
      [1512, 982],
    ]) {
      const layout = layoutWorld(12, width!, height!)
      const model = new WallModel()
      model.setFloor(floorSpots(layout), frontRow(layout), walls(layout))
      model.apply({ type: 'snapshot', ...state, guests: [], messages: [] })
      for (let id = 1; id <= 200; id++) model.apply({ type: 'guest_joined', guest: guest(id) })
      // the longest walk takes 20 seconds
      for (let frame = 0; frame < 25 * 30; frame++) model.tick(1000 / 30)
      const left = [...model.actors.values()].filter((actor) => actor.strolling)
      expect([width, height, left.map((actor) => actor.guest.id)]).toEqual([width, height, []])
    }
  })

  it('never leaves a guest walking for ever, however the walls lie', () => {
    const model = new WallModel()
    // a place nobody can walk to, being inside a wall
    model.setFloor([{ x: 0.5, y: 0.5 }], 0.1, [{ x: 0.4, y: 0.4, width: 0.2, height: 0.2 }])
    model.apply({ type: 'snapshot', ...state, guests: [], messages: [] })
    model.apply({ type: 'guest_joined', guest: guest(1) })
    for (let frame = 0; frame < 45 * 30; frame++) model.tick(1000 / 30)
    const actor = model.actors.get(1)!
    expect([actor.strolling, actor.moving]).toEqual([false, false])
    expect(actor.position.x).toBeCloseTo(0.5)
    expect(actor.position.y).toBeCloseTo(0.5)
  })

  it('keeps a place for as long as its guest is here, and reuses it afterwards', () => {
    const model = loaded()
    model.apply({ type: 'guest_removed', guestId: 1 })
    expect(model.actors.get(2)!.slot).toBe(1)
    model.apply({ type: 'guest_joined', guest: guest(3) })
    expect(model.actors.get(3)!.slot).toBe(0)
  })

  it('keeps guests off the ponds and borders, by phone or on their way in', () => {
    const layout = layoutWorld(12, 1512, 982)
    const barriers = walls(layout)
    const spots = floorSpots(layout)
    const lowLeft = spots.reduce((a, b) => (b.y - b.x > a.y - a.x ? b : a))
    const lowRight = spots.reduce((a, b) => (b.y + b.x > a.y + a.x ? b : a))
    const stuck = (p: { x: number; y: number }) => barriers.some((wall) => inside(p, wall))

    for (const spot of [lowLeft, lowRight]) {
      const model = new WallModel()
      model.setFloor([spot], frontRow(layout), barriers)
      model.apply({ type: 'snapshot', ...state, guests: [], messages: [] })
      model.apply({ type: 'guest_joined', guest: guest(1) })
      const actor = model.actors.get(1)!
      for (let i = 0; i < 400 && actor.strolling; i++) {
        model.tick(100)
        expect(stuck(actor.position)).toBe(false)
      }
      expect(actor.position).toEqual(spot)

      // then every which way from there, into whatever is nearby
      let random = 7
      for (let i = 0; i < 1500; i++) {
        random = (random * 48271) % 2147483647
        const action = (['up', 'down', 'left', 'right'] as const)[random % 4]
        model.apply({ type: 'action', guestId: 1, action })
        expect(stuck(model.target(actor))).toBe(false)
      }
    }
  })

  it('greets each arrival by name in turn, leaving out whoever was removed meanwhile', () => {
    const model = loaded()
    model.tick(33)
    // those already here when the wall opened are not greeted
    expect(model.welcomed).toBeNull()
    for (const id of [3, 4, 5]) model.apply({ type: 'guest_joined', guest: guest(id) })
    model.apply({ type: 'guest_removed', guestId: 4 })
    model.tick(33)
    expect(model.welcomed?.guest.id).toBe(3)
    model.tick(4000)
    expect(model.welcomed?.guest.id).toBe(5)
    model.apply({ type: 'guest_removed', guestId: 5 })
    model.tick(33)
    expect(model.welcomed).toBeNull()
  })

  it('points out whoever has just walked in or moved, for a while', () => {
    const model = loaded()
    const pointed = () =>
      [...model.actors.values()].filter((a) => a.pointRemaining > 0).map((a) => a.guest.id)
    expect(pointed()).toEqual([])
    model.apply({ type: 'guest_joined', guest: guest(3) })
    model.apply({ type: 'action', guestId: 1, action: 'left' })
    model.apply({ type: 'action', guestId: 2, action: 'say_hi' })
    expect(pointed()).toEqual([1, 3])
    model.tick(15_000)
    expect(pointed()).toEqual([])
  })

  it('remembers who just moved, waved or spoke, for their name', () => {
    const model = loaded()
    model.apply({ type: 'action', guestId: 1, action: 'say_hi' })
    model.apply({ type: 'message_added', message: message(1, 2) })
    expect([...model.actors.values()].map((a) => a.nameRemaining > 0)).toEqual([true, true])
    model.tick(10_000)
    expect([...model.actors.values()].map((a) => a.nameRemaining)).toEqual([0, 0])
  })
})

describe('a day played back', () => {
  const layout = layoutWorld(12, 1512, 982)
  const carpet = aisle(layout)
  /** The same draws every time. */
  const random = () => {
    let seed = 1
    return () => (seed = (seed * 16807) % 2147483647) / 2147483647
  }
  function room(lively: boolean) {
    const model = new WallModel(random(), lively)
    model.setFloor(floorSpots(layout), frontRow(layout), walls(layout), carpet)
    const guests = Array.from({ length: 30 }, (_, i) => guest(i + 1))
    model.apply({ type: 'snapshot', ...state, guests, messages: [] })
    return model
  }

  it('has guests stroll, wave and jump by themselves, and keep off the carpet', () => {
    const model = room(true)
    const start = [...model.actors.values()].map((actor) => model.target(actor))
    let waved = false
    let jumped = false
    for (let t = 0; t < 60_000; t += 100) {
      model.tick(100)
      for (const actor of model.actors.values()) {
        waved ||= actor.hiRemaining > 0
        jumped ||= actor.hopRemaining > 0
        const at = model.target(actor)
        expect(walls(layout).some((wall) => inside(at, wall))).toBe(false)
        if (actor.walkedTo) expect(inside(at, carpet)).toBe(false)
      }
    }
    const moved = [...model.actors.values()].filter(
      (actor, i) => stepsApart(model.target(actor), start[i]!) > 0,
    )
    expect(moved.length).toBeGreaterThan(20)
    expect([waved, jumped]).toEqual([true, true])
  })

  it('leaves them be at the wedding itself, where they steer their own', () => {
    const model = room(false)
    for (let t = 0; t < 60_000; t += 100) model.tick(100)
    for (const actor of model.actors.values()) {
      expect([actor.walkedTo, actor.hiRemaining, actor.hopRemaining]).toEqual([null, 0, 0])
    }
  })
})
