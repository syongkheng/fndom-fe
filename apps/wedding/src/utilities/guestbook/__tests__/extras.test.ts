/** The characters the owner adds for atmosphere: nameless, and walked about by the wall itself. */
import { describe, expect, it, vi } from 'vitest'
import { MOMENT_MS } from '@/constants/Guestbook'
import type { GuestbookGuest } from '@/interfaces/Guestbook.model'
import { character } from '../cast'
import { MirrorModel } from '../mirror'
import { MARCH_FROM } from '../moments'
import { writingFor } from '../phoneView'
import { drawFrame } from '../render'
import { createSceneReporter } from '../scene'
import { WallModel, type WallActor } from '../wallModel'
import {
  aisle,
  crosses,
  floorSpots,
  frontRow,
  inside,
  layoutWorld,
  walls,
  type Area,
  type Point,
} from '../world'

const avatar = character('man', () => 0)
const guest = (id: number): GuestbookGuest => ({ id, nickname: `G${id}`, avatar })
const extra = (id: number): GuestbookGuest => ({ id, nickname: '', avatar })
const state = { title: 'T', tableCount: 12, isOpen: true, isPaused: false }

/** The same numbers every run. */
function seeded(seed = 7) {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647
}

/** A wall with its floor laid out, holding these, all of them there since it opened. */
function party(guests: GuestbookGuest[], width = 1920, height = 1080, random = seeded()) {
  const layout = layoutWorld(12, width, height)
  const model = new WallModel(random)
  const ponds = walls(layout)
  const carpet = aisle(layout)
  model.setFloor(floorSpots(layout), frontRow(layout), ponds, carpet)
  model.apply({ type: 'snapshot', ...state, guests, messages: [] })
  return { model, layout, carpet, ponds }
}

const run = (model: WallModel, ms: number, each?: () => void) => {
  for (let t = 0; t < ms; t += 50) {
    model.tick(50)
    each?.()
  }
}

const crowd = (count: number, from = 1) => Array.from({ length: count }, (_, i) => extra(from + i))
const at = (model: WallModel) =>
  [...model.actors.values()].map((actor) => ({ ...model.target(actor) }))

describe('an extra walking in', () => {
  it('comes from the door with no welcome, no arrow and no name time', () => {
    const { model } = party([guest(1)])
    model.apply({ type: 'guest_joined', guest: extra(2) })
    const actor = model.actors.get(2)!
    expect([actor.strolling, actor.nameRemaining, actor.pointRemaining]).toEqual([true, 0, 0])
    model.tick(50)
    expect(model.welcomed).toBeNull()
    // and a guest after them is still greeted
    model.apply({ type: 'guest_joined', guest: guest(3) })
    model.tick(50)
    expect(model.welcomed?.guest.id).toBe(3)
  })
})

describe('an extra strolling', () => {
  it('rests 3 to 10 seconds, then takes 2 to 6 steps a quarter of a second apart', () => {
    const { model } = party([extra(1)], 1920, 1080, seeded(3))
    const actor = model.actors.get(1)!
    let time = 0
    const steps: number[] = []
    let last = model.target(actor)
    run(model, 120_000, () => {
      time += 50
      const now = model.target(actor)
      if (now.x !== last.x || now.y !== last.y) steps.push(time)
      last = now
    })
    expect(steps.length).toBeGreaterThan(10)
    expect(steps[0]).toBeGreaterThanOrEqual(3000)
    const walks = [[steps[0]!]]
    for (let i = 1; i < steps.length; i++) {
      const gap = steps[i]! - steps[i - 1]!
      if (gap === 250) walks.at(-1)!.push(steps[i]!)
      else {
        expect(gap).toBeGreaterThanOrEqual(3000)
        walks.push([steps[i]!])
      }
    }
    // one stopped short by a pond or the carpet may be of a single step
    for (const walk of walks) expect(walk.length).toBeLessThanOrEqual(6)
    expect(walks.some((walk) => walk.length >= 2)).toBe(true)
  })

  it.each([
    [1512, 982],
    [1080, 1920],
    [2560, 720],
    [1920, 384],
    [320, 568],
  ])('never goes into a pond, onto the carpet or across it (%i×%i)', (width, height) => {
    const { model, carpet, ponds } = party(crowd(40), width, height)
    const area: Area = carpet
    const side = (p: Point) => p.x < 0.5
    const before = new Map([...model.actors.values()].map((a) => [a.guest.id, model.target(a)]))
    const sides = new Map([...before].map(([id, p]) => [id, side(p)]))
    let moves = 0
    run(model, 300_000, () => {
      for (const actor of model.actors.values()) {
        const { id } = actor.guest
        const now = model.target(actor)
        const was = before.get(id)!
        if (now.x === was.x && now.y === was.y) continue
        moves++
        expect(inside(now, area)).toBe(false)
        expect(crosses(was, now, area)).toBe(false)
        expect(ponds.some((pond) => inside(now, pond))).toBe(false)
        expect(side(now)).toBe(sides.get(id))
        before.set(id, now)
      }
    })
    expect(moves).toBeGreaterThan(200)
  })

  it('stands still while paused, and while the couple walk in', () => {
    const { model } = party(crowd(10))
    model.apply({ type: 'event_updated', ...state, isPaused: true })
    const before = at(model)
    run(model, 30_000)
    expect(at(model)).toEqual(before)

    model.apply({ type: 'event_updated', ...state })
    model.apply({ type: 'cue', cue: 'march' })
    run(model, MARCH_FROM)
    const marching = at(model)
    run(model, MOMENT_MS.march - MARCH_FROM - 100)
    expect(at(model)).toEqual(marching)
    run(model, 30_000)
    expect(at(model)).not.toEqual(marching)
  })

  it('leaves real guests where they are', () => {
    const { model } = party([guest(1), extra(2)])
    const actor = model.actors.get(1)!
    const before = model.target(actor)
    run(model, 60_000)
    expect([actor.walkedTo, model.target(actor)]).toEqual([null, before])
  })

  it('is taken back off the carpet when a resize puts them on it', () => {
    const { model, carpet } = party([extra(1)])
    const actor = model.actors.get(1)!
    actor.walkedTo = { x: carpet.x - 0.005, y: 0.5 }
    const narrow = layoutWorld(12, 1080, 1920)
    model.setFloor(floorSpots(narrow), frontRow(narrow), walls(narrow), aisle(narrow))
    expect(inside(model.target(actor), aisle(narrow))).toBe(false)
    expect([actor.walkedTo, actor.position]).toEqual([null, model.target(actor)])
  })

  it('is told to the phones like anyone’s walking, and the phone decides nothing', () => {
    const { model, layout } = party([extra(1)])
    const reporter = createSceneReporter()
    const size: [number, number] = [layout.width, layout.height]
    reporter.next(model, size, 0)
    reporter.commit()
    let moved = false
    run(model, 30_000, () => {
      const frame = reporter.next(model, size, 0)
      if (frame?.p?.length) moved = true
      reporter.commit()
    })
    expect(moved).toBe(true)

    const mirror = new MirrorModel()
    mirror.receive({ type: 'room', full: true, v: 1, size, guests: [extra(1)], p: [[1, 100, 900]] })
    const actor = mirror.actors.get(1)!
    const stood = { ...actor.position }
    for (let i = 0; i < 600; i++) mirror.tick(50)
    expect(actor.position).toEqual(stood)
  })
})

describe('the bouquet', () => {
  it('goes to a guest, never an extra', () => {
    const { model } = party([...crowd(30), guest(31)])
    for (let i = 0; i < 20; i++) {
      model.play('bouquet')
      expect(model.director.catcher).toBe(31)
    }
    // whoever was to catch it has left: it is not passed to an extra
    model.apply({ type: 'guest_removed', guestId: 31 })
    model.tick(50)
    expect(model.director.catcher).toBeNull()
  })

  it('stays with the bride when there are only extras, also when the whole day is played', () => {
    const { model } = party(crowd(5))
    model.play('bouquet')
    model.tick(50)
    expect(model.director.catcher).toBeNull()
    model.playAll()
    for (let i = 0; i < 4000 && model.director.moment !== 'bouquet'; i++) model.tick(50)
    expect([model.director.moment, model.director.catcher]).toEqual(['bouquet', null])
  })
})

describe('the names', () => {
  /** A canvas that draws nothing and keeps what is written on it. */
  function canvas(written: string[]) {
    return new Proxy({} as Record<string | symbol, unknown>, {
      get: (held, name) => {
        if (name in held) return held[name]
        if (name === 'measureText') return () => ({ width: 40 })
        if (name === 'fillText') return (text: string) => written.push(text)
        return () => ({})
      },
      set: (held, name, value) => ((held[name] = value), true),
    }) as unknown as CanvasRenderingContext2D
  }

  it('writes none for an extra on the big screen, and no empty tab', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const { model, layout } = party([guest(1), extra(2), extra(3)])
    const written: string[] = []
    const size = { width: layout.width, height: layout.height }
    const labels = { welcome: 'Welcome', hi: 'Hi', say: (key: string) => key }
    drawFrame(canvas(written), model, layout, size, 0, labels)
    expect(written).toContain('G1')
    expect(written).not.toContain('')
  })

  it('writes none for an extra on a phone either', () => {
    const { model, layout } = party([guest(1), extra(2)])
    const size = { width: 360, height: 260 }
    const anchors = new Map(
      [...model.actors.keys()].map((id) => {
        const actor = model.actors.get(id) as WallActor
        actor.position = { x: id * 0.05, y: 200 / 1000 }
        const x = layout.floor.x + actor.position.x * layout.floor.width
        const y = layout.floor.y + actor.position.y * layout.floor.height
        return [id, { x, head: y - 30, chin: y - 15, foot: y }]
      }),
    )
    const view = { x: 0, y: 0, zoom: 0.5 }
    const scene = { model, layout, world: size, view, size, ownId: 1, whole: false }
    const couple = { x: 300, y: 0, width: 40, height: 40 }
    const { names } = writingFor(canvas([]), scene, anchors, 1, couple)
    expect(names.map((name) => name.text)).toEqual(['G1'])
  })
})
