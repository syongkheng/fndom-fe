import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HI_MS, MOMENT_MS } from '@/constants/Guestbook'
import { i18n } from '@/i18n'
import type { RoomMessage } from '@/interfaces/Guestbook.model'
import { GUEST_CONTROLS } from '@/stores/guestControls'
import { characters } from '@/utilities/guestbook/cast'
import { GUESTS_GONE_MS } from '@/utilities/guestbook/farewell'
import { SCENE_VERSION } from '@/utilities/guestbook/scene'
import RoomView from '../RoomView.vue'

vi.mock('@/utilities/guestbook/ambient', async (original) => ({
  ...(await original<typeof import('@/utilities/guestbook/ambient')>()),
  prefersStill: () => true,
}))

/** The words written on each picture drawn on the page's canvas, the latest last. */
let pictures: string[][] = []

function context(canvas: HTMLCanvasElement) {
  const own: Record<string | symbol, unknown> = {
    canvas,
    measureText: (text: string) => ({ width: text.length * 7 }),
    createImageData: (width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    }),
    getImageData: (_x: number, _y: number, width: number, height: number) => ({
      width,
      height,
      data: new Uint8ClampedArray(width * height * 4),
    }),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  }
  return new Proxy(own, {
    get: (held, name) =>
      name in held
        ? held[name]
        : (first: unknown) => {
            if (!canvas.isConnected) return
            // each picture begins by being wiped
            if (name === 'fillRect' && first === 0) pictures.push([])
            if (name === 'fillText') pictures.at(-1)?.push(String(first))
          },
    set: () => true,
  }) as unknown as CanvasRenderingContext2D
}

const latest = () => pictures.at(-1) ?? []

describe('the room on a phone that asks for less motion', () => {
  let wrapper: VueWrapper
  let say: (message: RoomMessage) => void

  const avatar = characters(() => 0.37)[0]!
  const guest = (id: number, nickname: string) => ({ id, nickname, avatar })
  const changed = (more: object) => say({ type: 'room', v: SCENE_VERSION, ...more })

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance', 'Date'] })
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (
      this: HTMLCanvasElement,
    ) {
      return context(this)
    } as never)
    vi.spyOn(HTMLCanvasElement.prototype, 'clientWidth', 'get').mockReturnValue(358)
    vi.spyOn(HTMLCanvasElement.prototype, 'clientHeight', 'get').mockReturnValue(260)
    const controls = {
      me: {
        guest: guest(1, 'Auntie May'),
        event: { title: 'T', tableCount: 12, isOpen: true, isPaused: false },
      },
      room: {
        watch: () => {},
        listen: (listener: typeof say) => {
          say = listener
          return () => {}
        },
      },
    }
    wrapper = mount(RoomView, {
      attachTo: document.body,
      global: { plugins: [i18n], provide: { [GUEST_CONTROLS as symbol]: controls } },
    })
    vi.advanceTimersByTime(1000)
    say({
      type: 'room',
      full: true,
      v: SCENE_VERSION,
      size: [1920, 1080],
      guests: [guest(1, 'Auntie May'), guest(2, 'Uncle Bo')],
      p: [
        [1, 2000, 8000],
        [2, 2400, 8000],
      ],
      moment: ['', 0, 0],
      evening: false,
      notes: [[1, 2, 'Best wishes', 0, 4000]],
    })
  })

  afterEach(() => {
    wrapper.unmount()
    pictures = []
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('takes a note and a wave down when their time is up, not many times later', () => {
    expect(latest()).toContain('Auntie May')
    expect(latest()).toContain('Best wishes')
    vi.advanceTimersByTime(5000)
    expect(latest()).not.toContain('Best wishes')

    // however long it has been since anything arrived, a new wave is a whole one
    vi.advanceTimersByTime(3000)
    changed({ p: [[1, 2000, 8000, HI_MS]] })
    expect(latest()).toContain('Hi!')
    vi.advanceTimersByTime(HI_MS - 500)
    expect(latest()).toContain('Hi!')
    vi.advanceTimersByTime(1000)
    expect(latest()).not.toContain('Hi!')
  })

  it('says whether a goodbye is on, and whether its own guest is still in the room', () => {
    const said = () => wrapper.emitted('farewell')?.map(([seen]) => seen)
    expect(said()).toEqual(['none'])
    // the screen is heard from all along, as a real one is
    const wait = (ms: number) => {
      for (let t = 0; t < ms; t += 1000) {
        vi.advanceTimersByTime(1000)
        changed({})
      }
    }
    changed({ moment: ['farewell', 0, 0] })
    expect(said()).toEqual(['none', 'in'])
    wait(GUESTS_GONE_MS)
    expect(said()).toEqual(['none', 'in', 'out'])
    wait(MOMENT_MS.farewell - GUESTS_GONE_MS)
    expect(said()).toEqual(['none', 'in', 'out', 'none'])
    // and nothing to tell from once the screen has gone quiet
    say({ type: 'room_off' })
    expect(said()?.at(-1)).toBeNull()
  })

  it('holds the whole screen, whatever is tapped, while its own guest is not in the room', async () => {
    const button = () => wrapper.get('button.room-view')
    const state = () => [
      wrapper.emitted('held')?.at(-1)?.[0] ?? false,
      button().attributes('aria-pressed'),
      button().attributes('aria-disabled'),
    ]
    expect(state()).toEqual([false, 'false', undefined])
    changed({ stage: ['gone', []] })
    await nextTick()
    expect(state()).toEqual([true, 'true', 'true'])
    await button().trigger('click')
    changed({ stage: ['gone', [1]] })
    await nextTick()
    // the tap was not kept for later: back with them, the picture follows them as it did
    expect(state()).toEqual([false, 'false', undefined])
  })

  it('draws while a moment or the lights run their course, and then rests', () => {
    vi.advanceTimersByTime(5000)
    const rested = pictures.length
    vi.advanceTimersByTime(2000)
    expect(pictures.length).toBe(rested)

    changed({ moment: ['kiss', 0, 0] })
    changed({ evening: true })
    vi.advanceTimersByTime(MOMENT_MS.kiss - 500)
    const during = pictures.length
    expect(during).toBeGreaterThan(rested + 5)
    vi.advanceTimersByTime(1500)
    const after = pictures.length
    vi.advanceTimersByTime(2000)
    expect(pictures.length).toBe(after)
  })
})
