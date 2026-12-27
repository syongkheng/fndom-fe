import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { computed, h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { ApiRoute } from '@shared/constants/ApiRoute'
import { i18n } from '@shared/i18n'
import { SITE, type SiteConfig } from '@shared/site'
import { useAuthenticationStore } from '@shared/stores/authentication'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import AppInitializer from '../AppInitializer.vue'

const srcPath = (rel: string) => fileURLToPath(new URL(rel, import.meta.url))

const onAuthChange = vi.fn()
const site: SiteConfig = {
  brand: 'main',
  useLinks: () => computed(() => ({ header: [], modules: [] })),
  menu: [],
  tabs: [],
  general: [],
  onAuthChange,
}
const global = { plugins: [i18n], provide: { [SITE as symbol]: site } }

describe('AppInitializer — heartbeat removed', () => {
  let wrapper: VueWrapper | undefined
  const fetchSpy = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    http.get.mockReset()
    http.post.mockReset()
    http.get.mockResolvedValue({ data: { data: [] } })
    http.post.mockResolvedValue({ data: { data: { exist: false } } })
    onAuthChange.mockReset()
    fetchSpy.mockReset()
    fetchSpy.mockResolvedValue(new Response('{}'))
    vi.stubGlobal('fetch', fetchSpy)
    vi.useFakeTimers()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    i18n.global.locale.value = 'en'
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it.each([
    ['en', 'Just a moment…'],
    ['zh', '请稍候…'],
  ] as const)(
    'asks the visitor to wait while it checks the session (%s)',
    async (locale, words) => {
      i18n.global.locale.value = locale
      http.post.mockReturnValueOnce(new Promise(() => {}))
      wrapper = mount(AppInitializer, { global })
      await wrapper.vm.$nextTick()

      expect(wrapper.get('.app-initializing').text()).toBe(words)
    },
  )

  it('verifies the session once on mount, then renders the slot', async () => {
    let resolve!: (v: unknown) => void
    http.post.mockReturnValueOnce(new Promise((r) => (resolve = r)))
    wrapper = mount(AppInitializer, {
      global,
      slots: { default: () => h('p', { class: 'app-body' }, 'app') },
    })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.app-initializing').exists()).toBe(true)
    expect(wrapper.find('.app-body').exists()).toBe(false)
    resolve({ data: { data: { exist: false } } })
    await flushPromises()
    expect(http.post).toHaveBeenCalledTimes(1)
    expect(http.post).toHaveBeenCalledWith(ApiRoute.AUTHENTICATE.TOKEN_VERIFICATION, {})
    expect(wrapper.find('.app-body').exists()).toBe(true)
  })

  it('tells the site when someone signs in or out', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/', component: { template: '<div />' } }],
    })
    wrapper = mount(AppInitializer, {
      global: { ...global, plugins: [i18n, router] },
      slots: { default: () => h('p', 'app') },
    })
    await flushPromises()
    expect(onAuthChange).not.toHaveBeenCalled()

    useAuthenticationStore().isAuthenticated = true
    await flushPromises()
    useAuthenticationStore().isAuthenticated = false
    await flushPromises()

    expect(onAuthChange.mock.calls).toEqual([[true], [false]])
  })

  it('sends no heartbeat: no fetch / POST on mount, over time, or on unload', async () => {
    const addSpy = vi.spyOn(window, 'addEventListener')
    wrapper = mount(AppInitializer, { global, slots: { default: () => h('p', 'app') } })
    await flushPromises()
    await vi.advanceTimersByTimeAsync(5 * 60_000)
    window.dispatchEvent(new Event('beforeunload'))

    expect(fetchSpy).not.toHaveBeenCalled()
    const posted = [...http.post.mock.calls, ...http.get.mock.calls].map((c) => String(c[0]))
    expect(posted.some((u) => u.includes('heartbeat'))).toBe(false)
    expect(http.post).toHaveBeenCalledTimes(1) // only the token verification
    expect(addSpy.mock.calls.some(([type]) => type === 'beforeunload')).toBe(false)
    addSpy.mockRestore()
  })

  it('HeartbeatUtils is gone and nothing in src imports it', () => {
    expect(existsSync(srcPath('../utilities/HeartbeatUtils.ts'))).toBe(false)
    expect(readFileSync(srcPath('../AppInitializer.vue'), 'utf8')).not.toMatch(/Heartbeat/)
  })
})
