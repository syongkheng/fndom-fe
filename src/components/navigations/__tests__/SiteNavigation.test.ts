import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import type { Component } from 'vue'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/interceptors/HttpClient', () => ({ default: http }))
const site = vi.hoisted(() => ({ wedding: false }))
vi.mock('@/constants/Site', () => ({
  get IS_WEDDING() {
    return site.wedding
  },
}))

import TopNavigation from '../TopNavigation.vue'
import MobileNavigation from '../MobileNavigation.vue'
import FooterNavigation from '../FooterNavigation.vue'
import DashboardView from '@/components/views/dashboard/DashboardView.vue'
import { useAuthenticationStore } from '@/stores/authentication'
import { useLayoutStateStore } from '@/stores/layoutState'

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
    global: { plugins: [i18n, router, ElementPlus], stubs: { transition: false } },
  })
  await flushPromises()
  return document.body.textContent ?? ''
}

const MODULES = ['nav.workbench', 'nav.house', 'nav.applePay', 'nav.camera', 'nav.admin']

describe('navigation by site', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    site.wedding = false
  })

  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  it.each([
    ['header', TopNavigation],
    ['menu', MobileNavigation],
    ['footer', FooterNavigation],
  ])('the main %s has no way into the guestbook', async (_, component) => {
    const text = await textOf(component)
    expect(text).toContain(t('nav.house'))
    expect(text).not.toMatch(/guestbook|wedding/i)
  })

  it('the main home page has no guestbook tile', async () => {
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
    })
    wrapper = mount(DashboardView, {
      shallow: true,
      global: { plugins: [i18n, router, ElementPlus] },
    })
    const tiles = wrapper.findAll('.tile-title').map((tile) => tile.text())
    expect(tiles).toEqual(['Flat plan', 'Payments', 'Surprise me'])
  })

  it('the wedding header shows its name and no modules', async () => {
    site.wedding = true
    const text = await textOf(TopNavigation)

    expect(wrapper!.get('.brand').text()).toBe(t('wedding.name'))
    expect(wrapper!.findAll('.primary-link')).toHaveLength(0)
    expect(text).toContain('EN')
    expect(text).toContain(t('nav.profile'))
  })

  it('the wedding menu has profile, privacy and logout only', async () => {
    site.wedding = true
    const text = await textOf(MobileNavigation)

    const links = [...document.querySelectorAll('a.menu-item')].map((a) => a.getAttribute('href'))
    expect(links).toEqual(['/privacy', '/profile'])
    expect(text).toContain(t('nav.logout'))
    for (const key of MODULES) expect(text).not.toContain(t(key))
  })

  it('the wedding footer has its name, profile and privacy, without the home tagline', async () => {
    site.wedding = true
    const text = await textOf(FooterNavigation)

    expect(wrapper!.get('.brand-name').text()).toContain(t('wedding.name'))
    expect(wrapper!.findAll('.footer-link').map((link) => link.text())).toEqual([
      t('footer.links.profile'),
      t('footer.links.privacy'),
    ])
    expect(text).not.toContain(t('footer.tagline'))
  })
})
