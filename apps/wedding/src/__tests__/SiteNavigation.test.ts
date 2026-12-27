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
import { weddingSite } from '@/site'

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
      provide: { [SITE as symbol]: weddingSite },
      stubs: { transition: false },
    },
  })
  await flushPromises()
  return document.body.textContent ?? ''
}

const MODULES = ['nav.workbench', 'nav.house', 'nav.budget', 'nav.camera']

describe('navigation on the wedding site', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
  })

  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  it("has the wedding site's icon beside its name in the header", async () => {
    await textOf(TopNavigation)

    expect(wrapper!.get('img.brand-mark').attributes('src')).toBe('/brand/wedding/favicon.svg')
  })

  it('has its name in the header and no modules', async () => {
    const text = await textOf(TopNavigation)

    expect(wrapper!.get('.brand').text()).toBe(t('wedding.name'))
    expect(wrapper!.findAll('.primary-link')).toHaveLength(0)
    expect(text).toContain('EN')
    expect(text).toContain(t('nav.profile'))
  })

  it('has profile, privacy and logout only in the menu', async () => {
    const text = await textOf(MobileNavigation)

    const links = [...document.querySelectorAll('a.menu-item')].map((a) => a.getAttribute('href'))
    expect(links).toEqual(['/privacy', '/profile'])
    expect(text).toContain(t('nav.logout'))
    for (const key of MODULES) expect(text).not.toContain(t(key))
  })

  it('has its name, profile and privacy in the footer, without the home tagline', async () => {
    const text = await textOf(FooterNavigation)

    expect(wrapper!.get('.brand-name').text()).toContain(t('wedding.name'))
    expect(wrapper!.findAll('.footer-link').map((link) => link.text())).toEqual([
      t('footer.links.profile'),
      t('footer.links.privacy'),
    ])
    expect(text).not.toContain(t('footer.tagline'))
  })

  it('has no tab bar', () => {
    expect(weddingSite.tabs).toEqual([])
  })
})
