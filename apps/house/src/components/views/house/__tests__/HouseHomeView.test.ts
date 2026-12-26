import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

// the planner needs WebGL: a stand-in, which also counts how often it was asked for
const planner = vi.hoisted(() => ({ asked: 0, broken: false }))
vi.mock('@/components/views/house/HousePlannerView.vue', () => ({
  get default() {
    planner.asked++
    if (planner.broken) throw new Error('chunk not found')
    return { template: '<div class="planner-stub" />' }
  },
}))

import { routes } from '@/router'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useLayoutStateStore } from '@shared/stores/layoutState'

const t = (key: string) => i18n.global.t(key)

let wrapper: VueWrapper | undefined

async function open(path = '/', signedIn = false) {
  useAuthenticationStore().isAuthenticated = signedIn
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(path)
  wrapper = mount(
    { template: '<RouterView />' },
    { global: { plugins: [i18n, router, ElementPlus] } },
  )
  await settle()
  return { page: wrapper, router }
}

async function settle() {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

const landing = () => wrapper!.find('.house-landing').exists()
const plannerShown = () => wrapper!.find('.planner-stub').exists()

describe('house home page', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    planner.asked = 0
    planner.broken = false
    i18n.global.locale.value = 'en'
    http.get.mockReset()
    http.post.mockReset()
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.restoreAllMocks()
  })

  it('explains itself on a first visit, without loading the planner', async () => {
    await open()

    expect(landing()).toBe(true)
    expect(plannerShown()).toBe(false)
    expect(planner.asked).toBe(0)
    expect(wrapper!.get('h1').text()).toBe(t('house.landing.title'))
    expect(wrapper!.get('a.privacy').attributes('href')).toBe('/privacy')
    expect(useLayoutStateStore().loginDialog.isVisible).toBe(false)

    await wrapper!.get('.signin button').trigger('click')
    expect(useLayoutStateStore().loginDialog.isVisible).toBe(true)
  })

  it.each(['fndom-house-welcomed', 'fndom-house-layout-v1', 'fndom-house-tips-seen'])(
    'opens the planner for a browser that has %s',
    async (key) => {
      localStorage.setItem(key, '1')
      await open()

      expect(plannerShown()).toBe(true)
      expect(landing()).toBe(false)
    },
  )

  it('opens the planner for someone who is signed in', async () => {
    await open('/', true)

    expect(plannerShown()).toBe(true)
  })

  it('opens the planner under the sign-in that a guarded page asked for', async () => {
    await open('/?showLogin=true')

    expect(plannerShown()).toBe(true)
  })

  it('goes to the planner from the button, and remembers it', async () => {
    const { router } = await open()

    await wrapper!.get('button.start').trigger('click')
    await settle()

    expect(plannerShown()).toBe(true)
    expect(localStorage.getItem('fndom-house-welcomed')).toBe('1')
    expect(router.currentRoute.value.path).toBe('/')
  })

  it('goes to the planner once a visitor signs in on the page', async () => {
    await open()

    useAuthenticationStore().isAuthenticated = true
    await settle()

    expect(plannerShown()).toBe(true)
  })

  it('never takes an open planner away, on sign-out or when the sign-in request goes', async () => {
    const { router } = await open('/?showLogin=true', true)

    useAuthenticationStore().isAuthenticated = false
    await router.push('/')
    await settle()

    expect(plannerShown()).toBe(true)
    expect(landing()).toBe(false)
  })

  it('always explains itself at /about, even to a signed-in visitor who has used it', async () => {
    localStorage.setItem('fndom-house-layout-v1', '{}')
    const { router } = await open('/about', true)

    expect(landing()).toBe(true)
    expect(planner.asked).toBe(0)
    // nothing to sign in to
    expect(wrapper!.find('.signin').exists()).toBe(false)

    await wrapper!.get('button.start').trigger('click')
    await settle()
    expect(router.currentRoute.value.path).toBe('/')
    expect(plannerShown()).toBe(true)
  })

  it('shows /about from the planner, and the planner again afterwards', async () => {
    const { router } = await open('/', true)

    await router.push('/about')
    await settle()
    expect(landing()).toBe(true)
    expect(plannerShown()).toBe(false)

    await router.push('/')
    await settle()
    expect(plannerShown()).toBe(true)
  })

  it('still opens the planner when the browser blocks storage', async () => {
    const blocked = () => {
      throw new Error('blocked')
    }
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked)
    await open('/about')

    await wrapper!.get('button.start').trigger('click')
    await settle()

    expect(plannerShown()).toBe(true)
  })

  it('says so, and offers a reload, when the planner cannot be loaded', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => {})
    planner.broken = true
    await open('/', true)

    expect(wrapper!.get('[role="alert"]').text()).toBe(t('house.landing.loadFailed'))
    expect(wrapper!.get('button.reload').text()).toBe(t('house.landing.reload'))
    expect(logged).toHaveBeenCalled()
  })

  it.each(['en', 'zh'] as const)('has every word of the first visit (%s)', async (locale) => {
    const missing: string[] = []
    i18n.global.setMissingHandler((_locale, key) => void missing.push(key))
    i18n.global.locale.value = locale

    await open()

    expect(missing).toEqual([])
    expect(wrapper!.get('h1').text()).toBe(t('house.landing.title'))
    expect(wrapper!.get('svg.plan').attributes('aria-label')).toBe(t('house.landing.artLabel'))
    i18n.global.setMissingHandler(null)
  })
})
