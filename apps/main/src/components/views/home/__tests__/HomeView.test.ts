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
  wrapper = mount(HomeView, { global: { plugins: [i18n, ElementPlus] } })
  await flushPromises()
  return wrapper
}

describe('awense.com home page', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    missingKeys.length = 0
    i18n.global.setMissingHandler((_locale, key) => void missingKeys.push(key))
    i18n.global.locale.value = 'en'
  })

  afterEach(() => {
    wrapper?.unmount()
    i18n.global.setMissingHandler(null)
    i18n.global.locale.value = 'en'
  })

  it.each(['en', 'zh'] as const)(
    'tells a signed-out visitor what each site is and needs (%s)',
    async (locale) => {
      i18n.global.locale.value = locale
      const page = await open()

      expect(page.get('h1').text()).toBe(t('landing.title'))
      for (const key of ['wedding', 'budget', 'house']) {
        const card = page.get(`a.tile[href="https://${key}.awense.com"]`)
        expect(card.text()).toContain(t(`landing.sites.${key}.desc`))
        expect(card.text()).toContain(t(`landing.sites.${key}.need`))
      }
      for (const key of ['landing.lead', 'landing.note', 'landing.facts.data', 'landing.signIn']) {
        expect(page.text(), key).toContain(t(key))
      }
      expect(missingKeys).toEqual([])
      expect(useLayoutStateStore().loginDialog.isVisible).toBe(false)

      await page.get('.signin button').trigger('click')
      expect(useLayoutStateStore().loginDialog.isVisible).toBe(true)
    },
  )

  it('takes a signed-in user straight to their sites, without the explanation', async () => {
    const page = await open()
    useAuthenticationStore().isAuthenticated = true
    await flushPromises()

    expect(page.find('.landing').exists()).toBe(false)
    expect(page.find('.hero').exists()).toBe(true)
    expect(page.findAll('a.tile')).toHaveLength(3)
    expect(page.text()).not.toContain(t('landing.title'))
    expect(missingKeys).toEqual([])
  })
})
