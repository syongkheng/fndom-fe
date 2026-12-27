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
    localStorage.clear()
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
    // and to the planner itself, not the page that explains it to a first-time visitor
    expect(localStorage.getItem('fndom-house-welcomed')).toBe('1')
    wrapper.unmount()
  })

  it('leads from a shared house to the planner itself', async () => {
    const layout = { version: 1, plan: 'HDB 5-room', items: [], custom: [] }
    http.get.mockReset().mockResolvedValue({ data: { data: { name: 'Our flat', data: layout } } })
    const router = createRouter({
      history: createMemoryHistory(),
      routes: ['/', '/house/view/:token'].map((path) => ({
        path,
        component: { template: '<div />' },
      })),
    })
    await router.push('/house/view/tok123')
    const stubs = { PlannerCanvas: true, ViewPanel: true, RoomLegend: true, FurnitureMenu: true }
    const wrapper = mount(HouseSharedView, { global: { plugins: [i18n, router], stubs } })
    await flushPromises()

    await wrapper.get('.bar button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
    expect(localStorage.getItem('fndom-house-welcomed')).toBe('1')
    wrapper.unmount()
  })
})
