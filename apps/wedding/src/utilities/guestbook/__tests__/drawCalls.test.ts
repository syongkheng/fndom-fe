/**
 * What the big screen and the demo draw, call by call: every method, argument and property set on the
 * canvas, over guests, notes, moments and the evening. A change here changes what is on the wall.
 */
import { createHash } from 'node:crypto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MOMENTS } from '@/constants/Guestbook'
import type { GuestbookMoment } from '@/interfaces/Guestbook.model'
import { characters } from '../cast'
import { drawBackdrop, drawFrame } from '../render'
import { TRY_DRAW } from '../tryParty'
import { WallModel } from '../wallModel'
import { aisle, floorSpots, frontRow, layoutWorld, walls } from '../world'

let log: string[] = []

const written = (value: unknown): string => {
  if (typeof value === 'number') return String(Math.round(value * 1000) / 1000)
  if (value instanceof HTMLCanvasElement) return `canvas ${value.width}x${value.height}`
  if (value && typeof value === 'object' && 'gradient' in value) return 'gradient'
  return JSON.stringify(value) ?? String(value)
}

/** A canvas context that writes down what it is told, or, with `quiet`, takes it in silence. */
function context(canvas: HTMLCanvasElement, quiet: boolean) {
  const note = (line: string) => void (quiet || log.push(line))
  const own: Record<string | symbol, unknown> = {
    canvas,
    measureText: (text: string) => {
      note(`measureText ${written(text)}`)
      return { width: [...text].length * 7.5 }
    },
    createImageData: (width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    }),
    createLinearGradient: (...args: number[]) => {
      note(`createLinearGradient ${args.map(written)}`)
      return { gradient: true, addColorStop: (...stop: unknown[]) => note(`stop ${stop}`) }
    },
    createRadialGradient: (...args: number[]) => {
      note(`createRadialGradient ${args.map(written)}`)
      return { gradient: true, addColorStop: (...stop: unknown[]) => note(`stop ${stop}`) }
    },
  }
  return new Proxy(own, {
    get: (held, name) =>
      name in held
        ? held[name]
        : (...args: unknown[]) => note(`${String(name)} ${args.map(written)}`),
    set: (_, name, value) => (note(`${String(name)}=${written(value)}`), true),
  }) as unknown as CanvasRenderingContext2D
}

const labels = {
  welcome: 'Welcome',
  hi: 'Hi!',
  say: (key: string, params?: Record<string, string>) => `${key} ${params?.name ?? ''}`,
}

/** A room with people walking, waving, jumping and speaking, then the given moment at `elapsed`. */
function room(width: number, height: number, tables: number, guests: number) {
  const layout = layoutWorld(tables, width, height)
  const model = new WallModel()
  model.setFloor(floorSpots(layout), frontRow(layout), walls(layout), aisle(layout))
  const cast = characters(() => 0.37)
  const people = Array.from({ length: guests }, (_, i) => ({
    id: i + 1,
    nickname: `Guest number ${i + 1}`,
    avatar: cast[i % cast.length]!,
  }))
  model.apply({
    type: 'snapshot',
    title: 'Mei & Jun',
    tableCount: tables,
    isOpen: true,
    isPaused: false,
    guests: people.slice(0, guests - 2),
    messages: [1, 2, 3, 4].map((id) => ({
      id,
      guestId: id,
      publicText: 'Wishing you a lifetime of love and laughter, both of you!',
      createdAt: id,
    })),
  })
  for (const guest of people.slice(guests - 2)) model.apply({ type: 'guest_joined', guest })
  for (let t = 0; t < 20; t++) model.tick(250)
  for (const [guestId, action] of [
    [1, 'say_greeting'],
    [5, 'say_hi'],
    [6, 'jump'],
    [7, 'left'],
    [8, 'up'],
  ] as const) {
    model.apply({ type: 'action', guestId, action })
  }
  model.tick(100)
  return { model, layout, size: { width, height } }
}

function record(draw: (ctx: CanvasRenderingContext2D) => void) {
  log = []
  draw(context(document.createElement('canvas'), false))
  return `${log.length} ${createHash('sha1').update(log.join('\n')).digest('hex').slice(0, 16)}`
}

describe('the drawing of the big screen', () => {
  beforeEach(() => {
    // pictures painted once on canvases of their own are not what is being watched
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      return context(this, true)
    } as never)
  })

  const frames: [string, GuestbookMoment | null, number][] = [
    ['between moments', null, 0],
    ...MOMENTS.flatMap((moment): [string, GuestbookMoment, number][] => [
      [moment, moment, 1500],
      [`${moment} later`, moment, 5200],
    ]),
  ]

  // first, so that nothing it paints has been painted and kept already
  it('paints the same scenery behind it', () => {
    const { layout, size } = room(1920, 1080, 12, 8)
    const spy = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      return context(this, false)
    } as never)
    const out = record((ctx) => drawBackdrop(ctx, layout, size.width, size.height))
    spy.mockRestore()
    expect(out).toMatchSnapshot()
  })

  it('is what it was, frame for frame', () => {
    const out: Record<string, string> = {}
    for (const [name, moment, elapsed] of frames) {
      const { model, layout, size } = room(1920, 1080, 12, 24)
      if (moment) {
        model.director.play(moment, model.actors.keys(), () => 0.4)
        model.director.elapsed = elapsed
        if (moment === 'finale') model.director.dusk = 1
      }
      out[name] = record((ctx) => drawFrame(ctx, model, layout, size, 4321, labels))
    }
    const paused = room(1280, 720, 30, 60)
    paused.model.state.isPaused = true
    out.paused = record((ctx) =>
      drawFrame(ctx, paused.model, paused.layout, paused.size, 999, labels),
    )
    const demo = room(560, 430, 6, 9)
    out.demo = record((ctx) =>
      drawFrame(ctx, demo.model, demo.layout, demo.size, 4321, labels, TRY_DRAW),
    )
    expect(out).toMatchSnapshot()
  })
})
