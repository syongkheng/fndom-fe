import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { h } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { ApiRoute } from '@/constants/ApiRoute'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
vi.mock('@/interceptors/HttpClient', () => ({ default: http }))

import AppInitializer from '../AppInitializer.vue'

const srcPath = (rel: string) => fileURLToPath(new URL(rel, import.meta.url))

describe('AppInitializer — heartbeat removed', () => {
  let wrapper: VueWrapper | undefined
  const fetchSpy = vi.fn()

  beforeEach(() => {
    setActivePinia(createPinia())
    http.get.mockReset()
    http.post.mockReset()
    http.get.mockResolvedValue({ data: { data: [] } })
    http.post.mockResolvedValue({ data: { data: { exist: false } } })
    fetchSpy.mockReset()
    fetchSpy.mockResolvedValue(new Response('{}'))
    vi.stubGlobal('fetch', fetchSpy)
    vi.useFakeTimers()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('verifies the session once on mount, then renders the slot', async () => {
    let resolve!: (v: unknown) => void
    http.post.mockReturnValueOnce(new Promise((r) => (resolve = r)))
    wrapper = mount(AppInitializer, { slots: { default: () => h('p', { class: 'app-body' }, 'app') } })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('.app-initializing').exists()).toBe(true)
    expect(wrapper.find('.app-body').exists()).toBe(false)
    resolve({ data: { data: { exist: false } } })
    await flushPromises()
    expect(http.post).toHaveBeenCalledTimes(1)
    expect(http.post).toHaveBeenCalledWith(ApiRoute.AUTHENTICATE.TOKEN_VERIFICATION, {})
    expect(wrapper.find('.app-body').exists()).toBe(true)
  })

  it('sends no heartbeat: no fetch / POST on mount, over time, or on unload', async () => {
    const addSpy = vi.spyOn(window, 'addEventListener')
    wrapper = mount(AppInitializer, { slots: { default: () => h('p', 'app') } })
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
