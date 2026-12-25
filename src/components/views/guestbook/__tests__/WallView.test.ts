import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import { WallModel } from '@/utilities/guestbook/wallModel'

const { server } = vi.hoisted(() => ({ server: { send: (_: unknown) => {} } }))
vi.mock('@/utilities/guestbook/socket', () => ({
  createGuestbookSocket: (options: { onMessage: (m: unknown) => void }) => {
    server.send = options.onMessage
    return { connect: vi.fn(), close: vi.fn(), send: vi.fn() }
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

describe('WallView', () => {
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
