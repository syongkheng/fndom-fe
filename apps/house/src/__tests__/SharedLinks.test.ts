import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import HouseSharedView from '@/components/views/house/HouseSharedView.vue'
import { useHouseSharesStore } from '@/stores/houseShares'

describe('share links on the house site', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
  })

  afterEach(() => vi.unstubAllGlobals())

  it('points a new link at the address the planner is on', () => {
    vi.stubGlobal('location', new URL('https://house.awense.com/'))

    expect(useHouseSharesStore().urlFor('tok123')).toBe(
      'https://house.awense.com/house/view/tok123',
    )
  })

  it('leads from a link that no longer works to the planner', async () => {
    http.get.mockReset().mockRejectedValue(new Error('gone'))
    const router = createRouter({
      history: createMemoryHistory(),
      routes: ['/', '/house/view/:token'].map((path) => ({
        path,
        component: { template: '<div />' },
      })),
    })
    await router.push('/house/view/tok123')
    const wrapper = mount(HouseSharedView, { global: { plugins: [i18n, router] } })
    await flushPromises()

    expect(http.get).toHaveBeenCalledWith('/house/view/tok123')
    expect(wrapper.text()).toContain(i18n.global.t('house.shared.missing'))
    await wrapper.get('.msg button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
    wrapper.unmount()
  })
})
