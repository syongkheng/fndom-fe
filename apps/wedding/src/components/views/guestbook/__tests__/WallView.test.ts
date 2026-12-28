import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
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
    const at = (cue: string, ago = 0) => ({ type: 'played', cue, ago })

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
    expect(held()).toEqual(['2', '3', '4', '5', '6', '7', '8', '9', 'F'])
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
      { type: 'played', cue: 'march', ago: 0 },
    ])

    await cue('Reset the stage').trigger('click')
    expect(sent().slice(3)).toEqual([
      { type: 'stage', stage: 'away' },
      { type: 'played', cue: 'reset', ago: 0 },
    ])
    expect(held()).toHaveLength(9)
    wrapper.unmount()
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
})
