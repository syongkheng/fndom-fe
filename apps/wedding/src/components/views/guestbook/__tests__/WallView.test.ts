import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { MOMENT_MS } from '@/constants/Guestbook'
import { i18n } from '@/i18n'
import { character, EVERYONE } from '@/utilities/guestbook/cast'
import { WallModel } from '@/utilities/guestbook/wallModel'

const { server } = vi.hoisted(() => ({
  server: {
    send: (_: unknown) => {},
    drop: () => {},
    /** What the screen has sent, while it could. */
    heard: [] as Record<string, unknown>[],
    open: true,
  },
}))
vi.mock('@/utilities/guestbook/socket', () => ({
  createGuestbookSocket: (options: {
    onMessage: (m: unknown) => void
    onStatus: (status: string) => void
  }) => {
    server.send = options.onMessage
    server.drop = () => options.onStatus('reconnecting')
    const send = (frame: Record<string, unknown>) => server.open && !!server.heard.push(frame)
    return { connect: vi.fn(), close: vi.fn(), send }
  },
}))

import WallView from '../WallView.vue'

const snapshot = {
  type: 'snapshot',
  title: 'T',
  tableCount: 2,
  isOpen: true,
  isPaused: false,
  guests: [],
  messages: [],
}
/** A screen opened once the couple have walked in. */
const arrived = { ...snapshot, recent: [{ cue: 'march', ago: 0 }] }

const wall = async (at: string) => {
  HTMLCanvasElement.prototype.getContext = () => null
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/guestbook/wall', component: WallView }],
  })
  await router.push(`/guestbook/wall${at}`)
  const wrapper = mount(WallView, { global: { plugins: [router, i18n] } })
  await flushPromises()
  return wrapper
}

const press = async (key: string, more: KeyboardEventInit = {}) => {
  window.dispatchEvent(new KeyboardEvent('keydown', { key, ...more }))
  await flushPromises()
}

/** A canvas that takes every call and draws nothing, for a screen whose frames must run. */
function blankContext(this: HTMLCanvasElement) {
  const pixels = (width: number, height: number) => ({
    width,
    height,
    data: new Uint8ClampedArray(width * height * 4),
  })
  const own: Record<string | symbol, unknown> = {
    canvas: this,
    measureText: (text: string) => ({ width: text.length * 7 }),
    createImageData: pixels,
    getImageData: (_x: number, _y: number, width: number, height: number) => pixels(width, height),
    createLinearGradient: () => ({ addColorStop: () => {} }),
    createRadialGradient: () => ({ addColorStop: () => {} }),
  }
  return new Proxy(own, {
    get: (held, name) => (name in held ? held[name] : () => {}),
    set: () => true,
  })
}

describe('WallView', () => {
  beforeEach(() => {
    server.heard = []
    server.open = true
  })

  it('tells the server what it plays, however it was asked, and later what it could not', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const wrapper = await wall('#key')
    server.send(arrived)
    const played = () => server.heard.filter((frame) => frame.type === 'played')
    const at = (cue: string, ago = 0) => ({ type: 'played', cue, ago, id: expect.any(Number) })

    await press('5')
    server.send({ type: 'cue', cue: 'kiss' })
    await press('l')
    await press('l')
    await press('s')
    // nothing was left to stop
    await press('s')
    expect(played()).toEqual([
      at('cake'),
      at('kiss'),
      at('lights_on'),
      at('lights_off'),
      at('stop'),
    ])

    // cut off: kept, with when, until the picture arrives again
    server.heard = []
    server.open = false
    server.drop()
    await press('2')
    vi.advanceTimersByTime(60_000)
    await press('l')
    server.open = true
    expect(played()).toEqual([])
    server.send(snapshot)
    expect(played()).toEqual([at('rings', 60_000), at('lights_on')])
    wrapper.unmount()
    vi.useRealTimers()
  })

  it('keeps each report until the server says it has it, and sends it again when it was lost', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const wrapper = await wall('#key')
    const played = () => server.heard.filter((frame) => frame.type === 'played')
    const acking = { ...arrived, acks: true }
    server.send(acking)
    await press('5')
    expect(played()).toEqual([{ type: 'played', cue: 'cake', ago: 0, id: expect.any(Number) }])
    const { id } = played()[0]!

    // the link was dead all along: the socket took the report and nothing came of it
    server.heard = []
    server.drop()
    vi.advanceTimersByTime(60_000)
    server.send(acking)
    expect(played()).toEqual([{ type: 'played', cue: 'cake', ago: 60_000, id }])
    // told it has arrived, it is not sent again
    server.send({ type: 'ack', id })
    server.heard = []
    server.drop()
    server.send(acking)
    expect(played()).toEqual([])

    // an earlier server says nothing back: once sent is sent
    server.drop()
    server.send(arrived)
    await press('4')
    server.heard = []
    server.drop()
    server.send(arrived)
    expect(played()).toEqual([])
    wrapper.unmount()
    vi.useRealTimers()
  })

  it('turns the day over before what it is told, as after a night hidden from view', async () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2027, 0, 2, 23, 0))
    vi.spyOn(HTMLCanvasElement.prototype, 'clientWidth', 'get').mockReturnValue(1512)
    vi.spyOn(HTMLCanvasElement.prototype, 'clientHeight', 'get').mockReturnValue(982)
    const wrapper = await wall('#key')
    HTMLCanvasElement.prototype.getContext = blankContext as never
    server.send(arrived)
    // hidden: no frames from here until the couple march in the next morning
    vi.setSystemTime(new Date(2027, 0, 3, 9, 0))
    server.send({ type: 'cue', cue: 'march' })
    await vi.advanceTimersByTimeAsync(MOMENT_MS.march + 5000)
    expect(wrapper.find('[aria-keyshortcuts="2"]').attributes('aria-disabled')).toBeUndefined()
    wrapper.unmount()
    vi.restoreAllMocks()
    vi.useRealTimers()
  })

  it('keeps nothing of a demo', async () => {
    const wrapper = await wall('?demo')
    await press('1')
    await press('l')
    const kept = server.heard.filter((frame) => ['played', 'stage'].includes(frame.type as string))
    expect(kept).toEqual([])
    wrapper.unmount()
  })

  it('names who caught the bouquet', async () => {
    const wrapper = await wall('#key')
    const guest = { id: 7, nickname: 'May', avatar: character(EVERYONE[0]!) }
    server.send({ ...arrived, guests: [guest] })
    await press('7')
    expect(server.heard.at(-1)).toMatchObject({ cue: 'bouquet', catcher: 7 })
    wrapper.unmount()
  })

  it('holds the couple back until the march-in, and tells the server where they are', async () => {
    const wrapper = await wall('#key')
    server.send(snapshot)
    await flushPromises()
    const cue = (name: string) =>
      wrapper.findAll('.wall-cue').find((button) => button.text().includes(name))!
    const held = () =>
      wrapper
        .findAll('.wall-cue[aria-disabled="true"]')
        .map((b) => b.attributes('aria-keyshortcuts'))
    const sent = () => server.heard.filter((frame) => ['played', 'stage'].includes(`${frame.type}`))

    expect(sent()).toEqual([{ type: 'stage', stage: 'away' }])
    // all the moments with the couple, and not the march-in that brings them
    expect(held()).toEqual(['2', '3', '4', '5', '6', '7', '8', '9', 'G'])
    expect(wrapper.text()).toContain('The couple are not on stage.')

    // refused from the screen's keys, its buttons, or the couple's phone
    await press('3')
    await cue('Cake cutting').trigger('click')
    server.send({ type: 'cue', cue: 'toast' })
    await flushPromises()
    expect(sent()).toHaveLength(1)

    await press('1')
    expect(held()).toEqual([])
    expect(sent().slice(1)).toEqual([
      { type: 'stage', stage: 'here' },
      { type: 'played', cue: 'march', ago: 0, id: expect.any(Number) },
    ])

    await cue('Reset the stage').trigger('click')
    expect(sent().slice(3)).toEqual([
      { type: 'stage', stage: 'away' },
      { type: 'played', cue: 'reset', ago: 0, id: expect.any(Number) },
    ])
    expect(held()).toHaveLength(9)
    wrapper.unmount()
  })

  it('says when it carries out a reset the couple picked, which the server has written down', async () => {
    const wrapper = await wall('#key')
    server.send(arrived)
    const told = () => server.heard.filter((frame) => ['played', 'stage'].includes(`${frame.type}`))
    server.send({ type: 'cue', cue: 'reset' })
    await flushPromises()
    expect(told()).toEqual([
      { type: 'stage', stage: 'here' },
      { type: 'stage', stage: 'away' },
      { type: 'played', cue: 'reset', ago: 0, id: expect.any(Number) },
    ])
    wrapper.unmount()
  })

  it('has phones drop what the screen itself drops, and only that', async () => {
    const wrapper = await wall('#key')
    server.send(snapshot)
    const hushes = () => server.heard.filter((frame) => frame.type === 'hush').length
    const asked = (...cues: string[]) => cues.forEach((cue) => server.send({ type: 'cue', cue }))

    // what the couple's phone does the other phones hear of from the server
    asked('march', 'toast', 'stop', 'march', 'reset')
    // and a moment on the screen may be stopped or replaced: nothing was still to come
    await press('l')
    await press('s')
    asked('march')
    await press('1')
    await press('s')
    asked('toast')
    await press('4')
    await press('3')
    expect(hushes()).toBe(0)

    // a moment waiting for the couple to arrive, asked for again: nothing changes
    asked('march', 'toast')
    await press('4')
    expect(hushes()).toBe(0)
    // pushed aside by another, then taken off with the march-in
    await press('2')
    expect(hushes()).toBe(1)
    await press('s')
    expect(hushes()).toBe(2)
    // and a goodbye cut short, which the phones say for as long as it lasts
    await press('g')
    await press('g')
    expect(hushes()).toBe(2)
    await press('s')
    expect(hushes()).toBe(3)
    wrapper.unmount()
  })

  it('is not taken back by older history over what it did while its link was quietly dead', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    const wrapper = await wall('#key')
    server.send(snapshot)
    const said = () => wrapper.get('[aria-live]').text()
    const reconnect = async (...recent: [string, number][]) => {
      server.drop()
      server.send({ ...snapshot, recent: recent.map(([cue, ago]) => ({ cue, ago })) })
      await flushPromises()
    }
    await press('1')
    // or the goodbye would wait for the couple to arrive
    await press('s')
    vi.advanceTimersByTime(10_000)
    // the link has died unnoticed: the goodbye is said into it
    await press('g')
    vi.advanceTimersByTime(10_000)
    await reconnect(['march', 20_000])
    expect(said()).toBe('Farewell')
    // what was done elsewhere since is taken
    vi.advanceTimersByTime(10_000)
    await reconnect(['march', 30_000], ['reset', 1000])
    expect(said()).toBe('')
    expect(wrapper.text()).toContain('The couple are not on stage.')

    // offline and in use: what the server was sent meanwhile still counts, if it is the later
    server.open = false
    server.drop()
    await press('1')
    vi.advanceTimersByTime(5000)
    server.open = true
    await reconnect(['reset', 1000])
    expect(said()).toBe('')
    expect(server.heard.at(-1)).toMatchObject({ type: 'stage', stage: 'away' })
    wrapper.unmount()
    vi.useRealTimers()
  })

  it('catches up with the other screens after it was cut off', async () => {
    const wrapper = await wall('#key')
    server.send(snapshot)
    await flushPromises()
    const stages = () => server.heard.filter((frame) => frame.type === 'stage').map((f) => f.stage)
    server.drop()
    server.send({ ...snapshot, recent: [{ cue: 'march', ago: 1000 }] })
    await flushPromises()
    expect(stages()).toEqual(['away', 'here'])
    wrapper.unmount()
  })

  it('fits the new model to the screen again after the wall link changes', async () => {
    const fit = vi.spyOn(WallModel.prototype, 'setFloor')
    HTMLCanvasElement.prototype.getContext = () => null
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/guestbook/wall', component: WallView }],
    })
    await router.push('/guestbook/wall#first')
    const wrapper = mount(WallView, { global: { plugins: [router, i18n] } })
    await flushPromises()
    server.send(snapshot)
    const first = fit.mock.contexts.at(-1)

    await router.push('/guestbook/wall#second')
    await flushPromises()
    server.send(snapshot)
    expect(fit.mock.contexts.at(-1)).not.toBe(first)
    wrapper.unmount()
  })

  it('plays moments from its number keys, and says which one for screen readers', async () => {
    HTMLCanvasElement.prototype.getContext = () => null
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/guestbook/wall', component: WallView }],
    })
    await router.push('/guestbook/wall?demo')
    const wrapper = mount(WallView, { global: { plugins: [router, i18n] } })
    await flushPromises()
    const press = async (key: string, more: KeyboardEventInit = {}) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key, ...more }))
      await flushPromises()
    }
    const said = () => wrapper.get('[aria-live]').text()
    const lights = () => wrapper.get('[aria-keyshortcuts="0"]').attributes('aria-pressed')

    // the couple have not walked in yet, so there is nobody to cut the cake
    await press('5')
    expect(said()).toBe('')
    expect(wrapper.text()).toContain('The couple are not on stage.')
    await press('1')
    expect(said()).toBe('Grand march-in')
    await press('Escape')
    await press('5')
    expect(said()).toBe('Cake cutting')
    expect(wrapper.get('[aria-current="true"]').text()).toContain('Cake cutting')
    await press('Escape')
    expect(said()).toBe('')
    // the browser's own shortcuts are left alone
    await press('1', { metaKey: true })
    expect(said()).toBe('')
    await press('l')
    expect(lights()).toBe('true')
    await press('p')
    expect(said()).toBe('Grand march-in')
    wrapper.unmount()
    await press('2')
  })

  it('keeps its buttons off the wall from H until H again, remembered', async () => {
    const idle = (wrapper: Awaited<ReturnType<typeof wall>>) =>
      wrapper.classes().includes('wall--idle')
    let wrapper = await wall('#key')
    await press('h')
    expect(idle(wrapper)).toBe(true)
    // neither the pointer nor a stray key brings them back; shortcuts still play
    await wrapper.trigger('pointermove')
    await wrapper.trigger('pointerdown')
    await press('q')
    await press('1')
    expect(idle(wrapper)).toBe(true)
    expect(wrapper.get('[aria-live]').text()).toBe('Grand march-in')
    wrapper.unmount()

    wrapper = await wall('#key')
    expect(idle(wrapper)).toBe(true)
    await press('h')
    expect(idle(wrapper)).toBe(false)
    wrapper.unmount()
  })
})
