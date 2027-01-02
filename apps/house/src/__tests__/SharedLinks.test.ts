import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import HouseSharedView from '@/components/views/house/HouseSharedView.vue'
import { FACING_KEY } from '@/constants/houseplan/storageKeys'
import { useHouseFacingStore } from '@/stores/houseFacing'
import { useHousePlanStore } from '@/stores/housePlan'
import { useHouseSharesStore } from '@/stores/houseShares'
import { fiveRoomBlocks } from '@/utilities/railGreen'

/** Opens a link to an empty shared house, without the parts that need a canvas. */
async function openLink(link: string) {
  const layout = { version: 1, plan: 'HDB 5-room', items: [], custom: [] }
  http.get.mockReset().mockResolvedValue({ data: { data: { name: 'Our flat', data: layout } } })
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/', '/house/view/:token'].map((path) => ({
      path,
      component: { template: '<div />' },
    })),
  })
  await router.push(link)
  const stubs = { PlannerCanvas: true, ViewPanel: true, RoomLegend: true, FurnitureMenu: true }
  const wrapper = mount(HouseSharedView, { global: { plugins: [i18n, router], stubs } })
  await flushPromises()
  return { wrapper, router }
}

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

  it('says in a link what shape the flat is, and nothing else about it', () => {
    vi.stubGlobal('location', new URL('https://house.awense.com/'))
    const facing = useHouseFacingStore()
    const units = fiveRoomBlocks().flatMap((b) => b.units.map((s) => ({ ...s, block: b.id })))
    const plain = 'https://house.awense.com/house/view/tok123'
    const link = () => useHouseSharesStore().urlFor('tok123')

    for (const [mirrored, sideWindow, query] of [
      [false, true, ''],
      [true, true, '?mirrored=1'],
      [false, false, '?noSideWindow=1'],
      [true, false, '?mirrored=1&noSideWindow=1'],
    ] as const) {
      // from a chosen unit, which gives away nothing else
      const unit = units.find((s) => s.mirrored === mirrored && s.sideWindow === sideWindow)!
      facing.setUnit(unit.block, unit.unit)
      expect(link()).toBe(plain + query)
      // and set by hand
      facing.clear()
      facing.setMirrored(mirrored)
      facing.setSideWindow(sideWindow)
      facing.setBearing(unit.facing)
      expect(link()).toBe(plain + query)
    }
  })

  const shape = (mirrored: boolean, sideWindow: boolean) => ({ mirrored, sideWindow })

  it.each([
    { query: '?mirrored=1', own: shape(false, true), shown: shape(true, true) },
    { query: '?mirrored=1', own: shape(true, false), shown: shape(true, true) },
    { query: '?noSideWindow=1', own: shape(false, true), shown: shape(false, false) },
    { query: '?mirrored=1&noSideWindow=1', own: shape(false, true), shown: shape(true, false) },
    { query: '', own: shape(true, false), shown: shape(false, true) },
    { query: '', own: shape(false, true), shown: shape(false, true) },
  ])('opens a link ending “$query” as the sharer saw it', async ({ query, own, shown }) => {
    const facing = useHouseFacingStore()
    facing.setMirrored(own.mirrored)
    facing.setSideWindow(own.sideWindow)
    await nextTick()
    const saved = localStorage.getItem(FACING_KEY)
    const { wrapper } = await openLink(`/house/view/tok123${query}`)

    expect(http.get).toHaveBeenCalledWith('/house/view/tok123')
    const plan = useHousePlanStore()
    expect(shape(plan.viewMirrored, plan.viewSideWindow)).toEqual(shown)
    expect(wrapper.find('.mirror').exists()).toBe(shown.mirrored)

    wrapper.unmount()
    expect(shape(plan.viewMirrored, plan.viewSideWindow)).toEqual(own)
    await nextTick()
    expect(localStorage.getItem(FACING_KEY)).toBe(saved)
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
    const { wrapper, router } = await openLink('/house/view/tok123')

    await wrapper.get('.bar button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/')
    expect(localStorage.getItem('fndom-house-welcomed')).toBe('1')
    wrapper.unmount()
  })
})
