import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import HomeView from '../HomeView.vue'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useLayoutStateStore } from '@shared/stores/layoutState'

const t = (key: string) => i18n.global.t(key)

let wrapper: VueWrapper | undefined
const missingKeys: string[] = []

async function open() {
  wrapper = mount(HomeView, {
    // the dashboard has its own tests
    global: { plugins: [i18n, ElementPlus], stubs: { ApplePayDashboardView: true } },
  })
  await flushPromises()
  return wrapper
}

const dashboard = (page: VueWrapper) => page.findComponent({ name: 'ApplePayDashboardView' })

describe('budget home page', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    missingKeys.length = 0
    i18n.global.setMissingHandler((_locale, key) => void missingKeys.push(key))
    http.get.mockReset()
    http.post.mockReset()
  })

  afterEach(() => {
    wrapper?.unmount()
    i18n.global.setMissingHandler(null)
    i18n.global.locale.value = 'en'
  })

  it.each(['en', 'zh'] as const)(
    'shows a signed-out visitor how to set up and offers sign-in, without a popup (%s)',
    async (locale) => {
      i18n.global.locale.value = locale
      const page = await open()

      for (const key of [
        'budget.intro',
        'budget.introMore',
        'budget.signIn',
        'budget.landing.setup',
        'budget.landing.features.listed.title',
        'budget.landing.features.charts.title',
        'budget.landing.features.cash.title',
        'budget.landing.features.export.title',
        'budget.landing.steps.key.title',
        'budget.landing.steps.shortcut.title',
        'budget.landing.steps.alerts.title',
        'budget.landing.facts.phone',
        'budget.landing.facts.banks',
        'budget.landing.facts.saved',
        'applepay.setup.title',
        'applepay.setup.step1Title',
        'applepay.setup.step2Title',
        'applepay.setup.step3Title',
        'applepay.setup.step4Title',
        'applepay.setup.step4DescSignedOut',
        'budget.guideSignIn',
      ]) {
        expect(page.text(), key).toContain(t(key))
      }
      expect(missingKeys).toEqual([])
      expect(page.text()).toContain('/v2/ss/ap/sms')
      expect(page.text()).not.toContain(t('applepay.setup.generateKey'))
      expect(dashboard(page).exists()).toBe(false)
      expect(http.get).not.toHaveBeenCalled()
      expect(http.post).not.toHaveBeenCalled()
      expect(useLayoutStateStore().loginDialog.isVisible).toBe(false)

      await page.get('.signin button').trigger('click')
      expect(useLayoutStateStore().loginDialog.isVisible).toBe(true)
    },
  )

  it('keeps the full guide folded away until the button at the top asks for it', async () => {
    const page = await open()
    const guide = page.get('details').element as HTMLDetailsElement
    expect(guide.open).toBe(false)
    expect(guide.querySelector('summary')?.textContent).toContain(t('applepay.setup.title'))
    expect(guide.textContent).toContain('/v2/ss/ap/sms')

    await page.get('button.setup').trigger('click')
    expect(guide.open).toBe(true)
  })

  it('shows the dashboard once signed in, and the guide again after sign-out', async () => {
    const page = await open()
    const auth = useAuthenticationStore()

    auth.isAuthenticated = true
    await flushPromises()
    expect(dashboard(page).exists()).toBe(true)
    expect(page.find('.signin').exists()).toBe(false)

    auth.isAuthenticated = false
    await flushPromises()
    expect(dashboard(page).exists()).toBe(false)
    expect(page.find('.signin').exists()).toBe(true)
  })
})
