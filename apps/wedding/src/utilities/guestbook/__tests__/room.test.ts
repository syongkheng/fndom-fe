/** The big screen on a guest's phone: what the wall reports, what the phone makes of it, the camera. */
import { createHash } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { MOMENT_MS, MOMENTS } from '@/constants/Guestbook'
import type { GuestbookGuest, RoomFrame } from '@/interfaces/Guestbook.model'
import { closeZoom, coupleBox, createCamera, onWall, wholeOrNone, wholeView } from '../camera'
import { MirrorModel, GLIDE_MS } from '../mirror'
import { cakeAt, coupleAt, Director, marks } from '../moments'
import { tabOf, writingFor, type PhoneScene } from '../phoneView'
import type { Anchor } from '../render'
import { createSceneReporter, HEARTBEAT_MS, SCENE_UNIT, SCENE_VERSION } from '../scene'
import { PERSON } from '../sprite'
import { WallModel } from '../wallModel'
import {
  aisle,
  crowdScale,
  floorSpots,
  frontRow,
  layoutWorld,
  pixel,
  walls,
  type WorldLayout,
} from '../world'

const guest = (id: number): GuestbookGuest => ({ id, nickname: `G${id}`, avatar: {} as never })
const SIZE: [number, number] = [1920, 1080]

function wall(guests = 3) {
  const layout = layoutWorld(12, ...SIZE)
  const model = new WallModel()
  model.setFloor(floorSpots(layout), frontRow(layout), walls(layout), aisle(layout))
  model.apply({
    type: 'snapshot',
    title: 'T',
    tableCount: 12,
    isOpen: true,
    isPaused: false,
    guests: Array.from({ length: guests }, (_, i) => guest(i + 1)),
    messages: [{ id: 1, guestId: 1, publicText: 'Hello', createdAt: 1 }],
  })
  return { model, layout }
}

// Phones and walls of different releases must lay a room out alike: they compare only a version.
describe('the world a phone rebuilds', () => {
  it('is the one this version of the scene means: if this fails, bump SCENE_VERSION', () => {
    const layouts = [
      layoutWorld(1, 800, 600),
      layoutWorld(12, 1920, 1080),
      layoutWorld(30, 1280, 720),
      layoutWorld(50, 1080, 1920),
    ].map((layout) => [layout, pixel(layout), crowdScale(layout, 150), frontRow(layout)])
    const digest = createHash('sha1').update(JSON.stringify(layouts)).digest('hex').slice(0, 16)
    expect([SCENE_VERSION, digest]).toMatchInlineSnapshot(`
      [
        2,
        "e28827c6de7035c1",
      ]
    `)
  })
})

describe('the empty stage, on a phone', () => {
  /** The wall's frames as the server would pass them on. */
  function follow() {
    const { model } = wall(3)
    const reporter = createSceneReporter()
    const phone = new MirrorModel()
    let at = 0
    const tell = () => {
      const frame = reporter.next(model, SIZE, (at += 1000))
      if (!frame) return
      reporter.commit()
      const { type: _, p, stage, ...rest } = frame
      const sent = { ...rest, type: 'room', ...(p && { p }), ...(stage && { stage }) }
      const guests = [...model.actors.values()].map((actor) => actor.guest)
      phone.receive((frame.full ? { ...sent, guests } : sent) as RoomFrame)
    }
    const run = (ms: number) => {
      for (let t = 0; t < ms; t += 100) {
        model.tick(100)
        phone.tick(100)
      }
    }
    return { model, phone, tell, run }
  }

  it('says where the couple are, and who has walked back in', () => {
    const { model, phone, tell, run } = follow()
    model.press('reset')
    tell()
    expect(phone.director.stage).toBe('away')
    model.press('march')
    run(MOMENT_MS.march)
    model.press('farewell')
    tell()
    expect([phone.director.moment, phone.director.stage]).toEqual(['farewell', 'here'])
    run(MOMENT_MS.farewell)
    tell()
    expect([phone.director.stage, [1, 2, 3].filter((id) => phone.present(id))]).toEqual([
      'gone',
      [],
    ])
    model.apply({ type: 'action', guestId: 2, action: 'say_hi' })
    tell()
    expect([1, 2, 3].filter((id) => phone.present(id))).toEqual([2])
  })

  it('puts a guest who comes back after the goodbye at the arch, not sliding from their old place', () => {
    const { model, phone, tell, run } = follow()
    model.press('march')
    run(MOMENT_MS.march)
    tell()
    model.press('farewell')
    tell()
    run(MOMENT_MS.farewell)
    tell()
    model.apply({ type: 'action', guestId: 2, action: 'say_hi' })
    tell()
    const door = model.actors.get(2)!.position
    const seen = phone.actors.get(2)!.position
    expect(Math.abs(seen.x - door.x)).toBeLessThanOrEqual(1 / SCENE_UNIT)
    expect(Math.abs(seen.y - door.y)).toBeLessThanOrEqual(1 / SCENE_UNIT)
  })

  it('says where the couple are with every change of moment, for a phone that ran ahead', () => {
    const { model, phone, tell, run } = follow()
    model.press('march')
    run(MOMENT_MS.march)
    tell()
    model.press('farewell')
    tell()
    // the phone's clock runs ahead: its goodbye is over before the wall stops the wall's
    for (let t = 0; t < MOMENT_MS.farewell; t += 100) phone.tick(100)
    expect(phone.director.stage).toBe('gone')
    model.press('stop')
    tell()
    expect([phone.director.moment, phone.director.stage]).toEqual([null, 'here'])
  })

  it('has the couple there when a wall of the earlier kind says nothing of it', () => {
    const phone = new MirrorModel()
    phone.director.stage = 'gone'
    phone.receive({ type: 'room', full: true, v: SCENE_VERSION, guests: [], size: SIZE })
    expect(phone.director.stage).toBe('here')
  })

  it('works out the way out from where each stood, as the wall does', () => {
    const { model, phone, tell, run } = follow()
    model.apply({ type: 'guest_joined', guest: guest(4) })
    tell()
    model.press('farewell')
    run(3000)
    tell()
    // the fourth was still on the way in when the goodbye began: they too leave from their place
    expect(model.actors.get(4)!.strolling).toBe(true)
    for (const id of [1, 2, 3, 4]) {
      const place = model.target(model.actors.get(id)!)
      const told = phone.target(phone.actors.get(id)!)
      expect(Math.abs(told.x - place.x)).toBeLessThanOrEqual(1 / SCENE_UNIT)
      expect(Math.abs(told.y - place.y)).toBeLessThanOrEqual(1 / SCENE_UNIT)
    }
  })
})

describe('what the wall reports', () => {
  it('says everything first, then only what changes, and a sign of life every 5 s', () => {
    const { model } = wall()
    const reporter = createSceneReporter()
    const first = reporter.next(model, SIZE, 0)!
    expect(first).toMatchObject({ type: 'scene', v: SCENE_VERSION, full: true, size: SIZE })
    expect(first.p).toHaveLength(3)
    expect(first).toMatchObject({ moment: ['', 0, 0], evening: false, notes: [] })
    reporter.commit()
    expect(reporter.next(model, SIZE, 250)).toBeNull()
    expect(reporter.next(model, SIZE, HEARTBEAT_MS)).toEqual({ type: 'scene', v: SCENE_VERSION })
    reporter.commit()

    model.apply({ type: 'action', guestId: 2, action: 'left' })
    const to = model.target(model.actors.get(2)!)
    expect(reporter.next(model, SIZE, 5250)).toEqual({
      type: 'scene',
      v: SCENE_VERSION,
      p: [[2, Math.round(to.x * SCENE_UNIT), Math.round(to.y * SCENE_UNIT)]],
    })
  })

  it('keeps what has not left until it has', () => {
    const { model } = wall()
    const reporter = createSceneReporter()
    reporter.next(model, SIZE, 0)
    reporter.commit()
    model.apply({ type: 'action', guestId: 2, action: 'say_hi' })
    expect(reporter.next(model, SIZE, 250)!.p).toHaveLength(1)
    // not sent: said again
    model.tick(100)
    expect(reporter.next(model, SIZE, 500)!.p![0]).toEqual([
      2,
      expect.any(Number),
      expect.any(Number),
      2400,
    ])
    reporter.commit()
    model.tick(100)
    expect(reporter.next(model, SIZE, 750)).toBeNull()
  })

  it('says a wave or a hop again when it starts again', () => {
    const { model } = wall()
    const reporter = createSceneReporter()
    reporter.next(model, SIZE, 0)
    reporter.commit()
    model.apply({ type: 'action', guestId: 3, action: 'jump' })
    expect(reporter.next(model, SIZE, 250)!.p![0]!.slice(3)).toEqual([0, 600])
    reporter.commit()
    for (let t = 0; t < 4; t++) {
      model.tick(200)
      if (reporter.next(model, SIZE, 500 + t * 250)) reporter.commit()
    }
    model.apply({ type: 'action', guestId: 3, action: 'jump' })
    expect(reporter.next(model, SIZE, 2000)!.p![0]!.slice(3)).toEqual([0, 600])
  })

  it('says moments, the lights, notes and the size when they change, and all of it after a reset', () => {
    const { model } = wall()
    const reporter = createSceneReporter()
    const next = () => {
      const frame = reporter.next(model, SIZE, 0)
      reporter.commit()
      return frame
    }
    next()
    model.tick(100)
    expect(next()).toMatchObject({ notes: [[1, 0, 10_000]] })
    model.play('kiss')
    expect(next()).toMatchObject({ moment: ['kiss', 0, 0] })
    model.tick(250)
    expect(next()?.moment).toBeUndefined()
    model.play('stop')
    expect(next()).toMatchObject({ moment: ['', 0, 0] })
    model.play('lights')
    expect(next()).toMatchObject({ evening: true })
    // held while paused, and said again with its time once it runs on
    model.state.isPaused = true
    expect(next()).toMatchObject({ notes: [[1, 0, expect.any(Number)]] })
    model.state.isPaused = false
    expect(next()?.notes).toHaveLength(1)
    expect(reporter.next(model, [1280, 720], 0)).toMatchObject({ size: [1280, 720] })
    reporter.reset()
    expect(next()).toMatchObject({ full: true, size: SIZE, evening: true })
  })

  it('stays well within a frame for a full room', () => {
    const { model } = wall(500)
    const frame = createSceneReporter().next(model, SIZE, 0)
    expect(JSON.stringify(frame).length).toBeLessThan(16 * 1024)
  })
})

const full = (more: Partial<RoomFrame> = {}): RoomFrame => ({
  type: 'room',
  full: true,
  v: SCENE_VERSION,
  size: SIZE,
  guests: [guest(1), guest(2)],
  p: [[1, 1000, 5000]],
  moment: ['', 0, 0],
  evening: false,
  notes: [[7, 1, 'Congrats', 0, 1000]],
  ...more,
})

describe('the room on the phone', () => {
  it('takes the wall’s word for where everyone is, and glides them there', () => {
    const model = new MirrorModel()
    model.receive(full())
    const actor = model.actors.get(1)!
    expect(model.size).toEqual(SIZE)
    expect(actor.position).toEqual({ x: 1000 / SCENE_UNIT, y: 5000 / SCENE_UNIT })
    // not yet said where the other is
    expect([model.placed(1), model.placed(2)]).toEqual([true, false])

    model.receive({ type: 'room', v: SCENE_VERSION, p: [[1, 3000, 5000, 2500, 600]] })
    model.tick(GLIDE_MS / 2)
    expect(actor.position.x).toBeCloseTo(2000 / SCENE_UNIT)
    expect(actor.moving).toBe(true)
    expect([actor.hiRemaining, actor.hopRemaining]).toEqual([2350, 450])
    model.tick(GLIDE_MS / 2)
    expect(actor.position.x).toBeCloseTo(3000 / SCENE_UNIT)
    model.tick(10)
    expect(actor.moving).toBe(false)

    model.receive({ type: 'room', v: SCENE_VERSION, p: [[1, 100, 100]] }, true)
    expect(actor.position).toEqual({ x: 100 / SCENE_UNIT, y: 100 / SCENE_UNIT })
  })

  it('runs a note’s time out, but not while paused or held by the moment', () => {
    const model = new MirrorModel()
    model.receive(full())
    const [bubble] = model.bubbles.visible
    model.state.isPaused = true
    model.tick(5000)
    model.state.isPaused = false
    model.receive({ type: 'room', v: SCENE_VERSION, moment: ['march', 0, 0] })
    model.tick(5000)
    expect(bubble!.remaining).toBe(1000)
    model.receive({ type: 'room', v: SCENE_VERSION, moment: ['', 0, 0] })
    // the same note said again is the same card
    model.receive({ type: 'room', v: SCENE_VERSION, notes: [[7, 1, 'Congrats', 0, 800]] })
    expect(model.bubbles.visible[0]).toBe(bubble)
    model.tick(801)
    expect(model.bubbles.visible).toEqual([])
  })

  it('drops a removed guest with their note, and adds a new one', () => {
    const model = new MirrorModel()
    model.receive(full())
    model.remove(1)
    expect([...model.actors.keys()]).toEqual([2])
    expect(model.bubbles.visible).toEqual([])
    model.upsert(guest(3))
    model.receive({ type: 'room', v: SCENE_VERSION, p: [[3, 1, 2]] })
    expect(model.placed(3)).toBe(true)
  })

  it('plays the moment from where the wall has got to, and ends it by itself', () => {
    const model = new MirrorModel()
    model.receive(full({ moment: ['finale', 2000, 0] }))
    expect(model.director.dusk).toBe(1)
    expect(model.director.elapsed).toBe(2000)
    model.tick(MOMENT_MS.finale)
    expect(model.director.moment).toBeNull()
  })
})

const inside = (x: number, y: number, shown: { x: number; y: number; w: number; h: number }) =>
  x >= shown.x && x <= shown.x + shown.w && y >= shown.y && y <= shown.y + shown.h

describe('the phone’s camera', () => {
  const walls_: [number, number][] = [
    [800, 600],
    [1280, 720],
    [1920, 1080],
    [3840, 2160],
    [2560, 1080],
    [1080, 1920],
  ]
  const phones = [
    { width: 288, height: 120 },
    { width: 343, height: 120 },
    { width: 358, height: 260 },
    { width: 428, height: 180 },
  ]

  /** Looks at one wall from one phone through every moment, with a guest all over the floor. */
  function film(
    layout: WorldLayout,
    view: { width: number; height: number },
    moment: (typeof MOMENTS)[number] | null,
    still: boolean,
  ) {
    const u = pixel(layout)
    const stage = marks(layout)
    const world = { width: layout.width, height: layout.height }
    const sprite = crowdScale(layout, 150)
    const zoom = closeZoom(view, sprite, u)
    const camera = createCamera()
    const director = new Director()
    if (moment) director.play(moment, [])
    let step = 0
    for (let t = 0; t <= (moment ? MOMENT_MS[moment] : 30_000); t += 250, step++) {
      director.elapsed = t
      const couple = coupleBox(coupleAt(moment, t, stage, still), u)
      // a walk that crosses the whole floor, the couple's front included
      const across = (step % 61) / 60
      const down = (step % 23) / 22
      const own = {
        x: layout.floor.x + across * layout.floor.width - 9 * sprite,
        y: layout.floor.y + down * layout.floor.height - 29 * sprite,
        width: 18 * sprite,
        height: 29 * sprite,
      }
      const cake = cakeAt(director, stage, still)
      const also =
        moment === 'cake'
          ? { x: (cake.x - 18) * u, y: (cake.y - 50) * u, width: 36 * u, height: 50 * u }
          : undefined
      const seen = camera.look({ view, world, zoom, couple, moment, also, own, still })
      const shown = { width: view.width / seen.zoom, height: view.height / seen.zoom }
      const centre = { x: seen.x + shown.width / 2, y: seen.y + shown.height / 2 }
      const visible = onWall(couple, world)
      const where = `${world.width}x${world.height} ${view.width}x${view.height} ${moment} ${t}`
      if (visible) {
        expect(wholeOrNone(centre, shown, visible), where).toBe(true)
        // while a moment plays, they are what is shown
        if (moment) {
          const box = { x: seen.x, y: seen.y, w: shown.width + 0.01, h: shown.height + 0.01 }
          expect(inside(visible.x + 0.005, visible.y + 0.005, box), where).toBe(true)
        }
      }
    }
  }

  it('never cuts the couple in half, on any screen, in any moment', () => {
    for (const [width, height] of walls_) {
      for (const tables of [2, 30]) {
        const layout = layoutWorld(tables, width, height)
        for (const view of phones) {
          for (const moment of [null, ...MOMENTS]) film(layout, view, moment, false)
          film(layout, view, null, true)
        }
      }
    }
  }, 60_000)

  const layout = layoutWorld(12, ...SIZE)
  const world = { width: SIZE[0], height: SIZE[1] }
  const view = { width: 358, height: 260 }
  const couple = coupleBox(coupleAt(null, 0, marks(layout)), pixel(layout))
  const own = (x: number, y: number) => ({ x: x - 18, y: y - 58, width: 36, height: 58 })
  const look = (camera: ReturnType<typeof createCamera>, at: [number, number], still = false) =>
    camera.look({ view, world, zoom: 1, couple, moment: null, own: own(...at), still })

  it('moves only once the guest leaves the middle third', () => {
    const camera = createCamera()
    const first = look(camera, [600, 800])
    expect(look(camera, [650, 800])).toEqual(first)
    const after = look(camera, [700, 800])
    expect(after.x).toBeCloseTo(700 - view.width / 6 - view.width / 2)
  })

  it('with less motion, jumps only as the guest reaches the edge', () => {
    const camera = createCamera()
    const first = look(camera, [600, 800], true)
    expect(look(camera, [740, 800], true)).toEqual(first)
    expect(look(camera, [780, 800], true).x).toBeCloseTo(780 - view.width / 2)
  })

  it('turns to the couple for a moment, and comes back', () => {
    const camera = createCamera()
    look(camera, [300, 900])
    const turned = camera.look({
      view,
      world,
      zoom: 1,
      couple,
      moment: 'kiss',
      own: own(300, 900),
      still: false,
    })
    expect(turned.x + view.width / 2).toBeCloseTo(couple.x + couple.width / 2)
    expect(look(camera, [300, 900]).x).toBeCloseTo(300 - view.width / 2)
  })

  it('shows the whole screen in the middle of the picture', () => {
    const whole = wholeView(view, world)
    expect(whole.zoom).toBeCloseTo(358 / 1920)
    expect(whole.x).toBeCloseTo(0)
    expect(whole.y).toBeLessThan(0)
  })
})

// Names, notes and the arrow are placed by the phone itself: none of them may lie over the couple.
describe('what the phone writes over its picture', () => {
  const layout = layoutWorld(12, ...SIZE)
  const ctx = {
    font: '',
    measureText: (text: string) => ({ width: text.length * 8 }),
  } as unknown as CanvasRenderingContext2D
  const size = { width: 358, height: 260 }
  const couple = { x: 129, y: 80, width: 100, height: 75 }

  /** Guests 1 to `count` standing all round the couple, seen by a camera at the screen's corner. */
  function room(count: number, at: (i: number) => [number, number], speakers = [1, 2, 3, 4]) {
    const model = new MirrorModel()
    model.receive(
      full({
        guests: Array.from({ length: count }, (_, i) => guest(i + 1)),
        p: [],
        notes: speakers.map((id) => [id, id, 'Congratulations to you', 0, 9000]),
      }),
    )
    const anchors = new Map<number, Anchor>()
    const scale = 2
    for (let id = 1; id <= count; id++) {
      const [x, y] = at(id - 1)
      model.actors.get(id)!.position = {
        x: (x - layout.floor.x) / layout.floor.width,
        y: (y - layout.floor.y) / layout.floor.height,
      }
      model.actors.get(id)!.walkedTo = model.actors.get(id)!.position
      anchors.set(id, { x, head: y - 29 * scale, chin: y - 24, foot: y + 16 })
    }
    const scene: PhoneScene = {
      model,
      layout,
      world: { width: SIZE[0], height: SIZE[1] },
      view: { x: 0, y: 0, zoom: 1 },
      size,
      ownId: 1,
      whole: false,
    }
    return { scene, anchors, scale }
  }

  const over = (a: typeof couple) =>
    a.x < couple.x + couple.width &&
    couple.x < a.x + a.width &&
    a.y < couple.y + couple.height &&
    couple.y < a.y + a.height

  it('keeps names, notes, waves and the arrow off the couple, wherever the guest stands', () => {
    let arrows = 0
    for (let x = 20; x <= 340; x += 16) {
      for (let y = 60; y <= 250; y += 10) {
        const everyone = (i: number): [number, number] =>
          i ? [30 + ((i * 67) % 300), 70 + ((i * 41) % 180)] : [x, y]
        // with and without a note of their own
        const speakers = x % 32 === 20 ? [1, 2, 3, 4] : [2, 3, 4]
        const { scene, anchors, scale } = room(12, everyone, speakers)
        const written = writingFor(ctx, scene, anchors, scale, couple)
        const where = `own at ${x},${y}`
        const own = written.names.find((name) => name.own)!
        // their own name is always there
        expect(own, where).toBeDefined()
        for (const name of written.names) expect(over(tabOf(name)), where).toBe(false)
        for (const card of written.cards) expect(over(card.box), where).toBe(false)
        if (written.arrow) expect(over(written.arrow.box), where).toBe(false)
        arrows += written.arrow ? 1 : 0
        expect(written.cards.length, where).toBeLessThanOrEqual(2)
      }
    }
    expect(arrows).toBeGreaterThan(0)
  })

  it('writes a name under the guest as they are drawn, not where they still stand', () => {
    const { scene, anchors, scale } = room(1, () => [60, 200], [])
    // on the way out they are drawn further down than the place they count as standing in
    const { head, chin, foot, x } = anchors.get(1)!
    anchors.set(1, { x, head: head + 20, chin: chin + 20, foot: foot + 20 })
    const [own] = writingFor(ctx, scene, anchors, scale, couple).names
    expect(own!.y).toBeCloseTo(head + 20 + PERSON.tall * scale + 2)
  })

  it('writes their own note first, one only in a short picture, none while paused', () => {
    // guests 1 and 2, well apart, on a wide picture
    const { scene, anchors, scale } = room(3, (i) => [[60, 500, 320][i]!, 250], [2, 1])
    scene.size = { width: 700, height: 260 }
    const ids = () => writingFor(ctx, scene, anchors, scale, couple).cards.length
    expect(writingFor(ctx, scene, anchors, scale, couple).cards[0]?.anchor.x).toBe(60)
    expect(ids()).toBe(2)
    scene.size = { width: 700, height: 150 }
    anchors.forEach((anchor) => Object.assign(anchor, { head: 60, chin: 74, foot: 136 }))
    expect(ids()).toBeLessThanOrEqual(1)
    scene.model.state.isPaused = true
    expect(ids()).toBe(0)
  })

  it('keeps the guest’s own name whole and clear, and nothing under a note or over them', () => {
    const meets = (a: typeof couple, b: typeof couple) =>
      a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
    // the couple wherever a moment may show them, on a tall picture and a very short one
    for (const [height, couple] of [
      [260, { x: 129, y: 80, width: 100, height: 75 }],
      [260, { x: 60, y: 150, width: 240, height: 80 }],
      [120, { x: 130, y: 30, width: 100, height: 75 }],
    ] as const) {
      for (let x = 20; x <= 340; x += 12) {
        for (let y = 60; y <= height - 4; y += 8) {
          const everyone = (i: number): [number, number] =>
            i ? [20 + ((i * 53) % 320), 60 + ((i * 37) % (height - 64))] : [x, y]
          const { scene, anchors, scale } = room(
            24,
            everyone,
            x % 24 === 20 ? [1, 2, 3] : [2, 3, 4],
          )
          scene.size = { width: 358, height }
          scene.model.actors.get(1)!.guest.nickname = 'Great Auntie Margaret Tan'
          const written = writingFor(ctx, scene, anchors, scale, couple)
          const where = `own at ${x},${y} of ${height}`
          const own = tabOf(written.names.find((name) => name.own)!)
          const body = { x: x - 18, y: y - 58, width: 36, height: 58 }
          expect(own.x, where).toBeGreaterThanOrEqual(0)
          expect(own.x + own.width, where).toBeLessThanOrEqual(358)
          expect(own.y, where).toBeGreaterThanOrEqual(0)
          expect(own.y + own.height, where).toBeLessThanOrEqual(height + 1)
          expect(meets(own, couple), where).toBe(false)
          const others = written.names.filter((name) => !name.own).map(tabOf)
          for (const card of written.cards) {
            expect(meets(own, card.box), where).toBe(false)
            for (const tab of others) expect(meets(tab, card.box), where).toBe(false)
          }
          for (const tab of others) {
            expect(meets(tab, own), where).toBe(false)
            expect(meets(tab, body), where).toBe(false)
          }
        }
      }
    }
  })

  it('writes only the guest’s own name over the whole screen', () => {
    const { scene, anchors, scale } = room(8, (i) => [30 + i * 40, 230])
    scene.whole = true
    expect(writingFor(ctx, scene, anchors, scale, couple).names.map((n) => n.text)).toEqual(['G1'])
  })
})
