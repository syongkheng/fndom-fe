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
import { houseSite } from '@/site'

const t = (key: string) => i18n.global.t(key)

let wrapper: VueWrapper | undefined

/** Mounts `component` as an admin (signed in) or a visitor sees it and returns the text on screen. */
async function textOf(component: Component, signedIn = true) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  const auth = useAuthenticationStore()
  auth.isAuthenticated = signedIn
  auth.userProfile.roles = signedIn ? ['SYSTEM_R5'] : []
  useLayoutStateStore().mobileNavMenu.setTrue()
  wrapper = mount(component, {
    attachTo: document.body,
    global: {
      plugins: [i18n, router, ElementPlus],
      provide: { [SITE as symbol]: houseSite },
      stubs: { transition: false },
    },
  })
  await flushPromises()
  return document.body.textContent ?? ''
}

const menuLinks = () =>
  [...document.querySelectorAll('a.menu-item')].map((a) => a.getAttribute('href'))

const OTHER_PAGES = ['nav.workbench', 'nav.house', 'nav.budget', 'nav.camera']

describe('navigation on the house site', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
  })

  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  it("has the house site's icon beside its name in the header", async () => {
    await textOf(TopNavigation)

    expect(wrapper!.get('img.brand-mark').attributes('src')).toBe('/brand/house/favicon.svg')
  })

  it('has its name in the header, with language, theme and profile and no page links', async () => {
    const text = await textOf(TopNavigation)

    expect(wrapper!.get('.brand').text()).toBe('Awense House')
    expect(wrapper!.findAll('.primary-link')).toHaveLength(0)
    expect(text).toContain('EN')
    expect(wrapper!.find('.theme-btn').exists()).toBe(true)
    expect(text).toContain(t('nav.profile'))
  })

  it('keeps the menu button on wide screens too, as the planner has no footer', async () => {
    await textOf(TopNavigation, false)

    expect(wrapper!.get('.menu-btn').classes()).toContain('menu-btn--always')
  })

  it.each([
    [true, ['/about', '/rail-green', '/privacy', 'https://awense.com', '/profile']],
    [false, ['/about', '/rail-green', '/privacy', 'https://awense.com']],
  ])('has about, Rail Green, privacy and the way back to awense.com in the menu (signed in: %s)', async (signedIn, links) => {
    const text = await textOf(MobileNavigation, signedIn)

    expect(menuLinks()).toEqual(links)
    expect(text).toContain(t('house.landing.menu'))
    expect(text).toContain(t('house.railGreen.menu'))
    expect(text).toContain(t('footer.links.awense'))
    expect(text).toContain(t(signedIn ? 'nav.logout' : 'nav.login'))
    for (const key of OTHER_PAGES) expect(text).not.toContain(t(key))
  })

  it('leads back to awense.com from the footer too, above profile and privacy', async () => {
    await textOf(FooterNavigation)

    expect(wrapper!.get('.brand-name').text()).toContain('Awense House')
    expect(wrapper!.findAll('.footer-link').map((link) => link.text())).toEqual([
      t('footer.links.awense'),
      t('footer.links.profile'),
      t('footer.links.privacy'),
    ])
    expect(houseSite.general.map((link) => link.path)).toEqual(['https://awense.com'])
  })

  it('has no tab bar', () => {
    expect(houseSite.tabs).toEqual([])
  })
})
