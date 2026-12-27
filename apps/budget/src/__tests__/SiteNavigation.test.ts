import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import type { Component } from 'vue'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import TopNavigation from '@shared/components/navigations/TopNavigation.vue'
import MobileNavigation from '@shared/components/navigations/MobileNavigation.vue'
import FooterNavigation from '@shared/components/navigations/FooterNavigation.vue'
import { SITE } from '@shared/site'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useLayoutStateStore } from '@shared/stores/layoutState'
import { budgetSite } from '@/site'
import { useApplePayStore } from '@/stores/applepay'

const t = (key: string) => i18n.global.t(key)

let wrapper: VueWrapper | undefined

/** Mounts a signed-in admin's view of `component` and returns the text on screen. */
async function textOf(component: Component) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  const auth = useAuthenticationStore()
  auth.isAuthenticated = true
  auth.userProfile.roles = ['SYSTEM_R5']
  useLayoutStateStore().mobileNavMenu.setTrue()
  wrapper = mount(component, {
    attachTo: document.body,
    global: {
      plugins: [i18n, router, ElementPlus],
      provide: { [SITE as symbol]: budgetSite },
      stubs: { transition: false },
    },
  })
  await flushPromises()
  return document.body.textContent ?? ''
}

const OTHER_PAGES = ['nav.workbench', 'nav.house', 'nav.budget', 'nav.camera']

describe('navigation on the budget site', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
  })

  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  it("has the budget site's icon beside its name in the header", async () => {
    await textOf(TopNavigation)

    expect(wrapper!.get('img.brand-mark').attributes('src')).toBe('/brand/budget/favicon.svg')
  })

  it('has its name in the header, with language, theme and profile and no page links', async () => {
    const text = await textOf(TopNavigation)

    expect(wrapper!.get('.brand').text()).toBe('Awense Budget')
    expect(wrapper!.findAll('.primary-link')).toHaveLength(0)
    expect(text).toContain('EN')
    expect(wrapper!.find('.theme-btn').exists()).toBe(true)
    expect(text).toContain(t('nav.profile'))
  })

  it('has privacy, profile and logout only in the menu', async () => {
    const text = await textOf(MobileNavigation)

    const links = [...document.querySelectorAll('a.menu-item')].map((a) => a.getAttribute('href'))
    expect(links).toEqual(['/privacy', '/profile'])
    expect(text).toContain(t('nav.logout'))
    for (const key of OTHER_PAGES) expect(text).not.toContain(t(key))
  })

  it('leads back to awense.com from the footer, above profile and privacy', async () => {
    await textOf(FooterNavigation)

    expect(wrapper!.get('.brand-name').text()).toContain('Awense Budget')
    expect(wrapper!.findAll('.footer-link').map((link) => link.text())).toEqual([
      t('footer.links.awense'),
      t('footer.links.profile'),
      t('footer.links.privacy'),
    ])
    expect(budgetSite.general.map((link) => link.path)).toEqual(['https://awense.com'])
  })

  it('has no tab bar', () => {
    expect(budgetSite.tabs).toEqual([])
  })

  it('forgets the spending on sign-out, so the next account does not see it', () => {
    const store = useApplePayStore()
    store.transactions = [{ id: 'tx-1' } as never]

    budgetSite.onAuthChange!(true)
    expect(store.transactions).toHaveLength(1)

    budgetSite.onAuthChange!(false)
    expect(store.transactions).toEqual([])
  })
})
