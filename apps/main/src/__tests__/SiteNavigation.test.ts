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
import HomeView from '@/components/views/home/HomeView.vue'
import { mainSite } from '@/site'

const t = (key: string) => i18n.global.t(key)

let wrapper: VueWrapper | undefined

const router = () =>
  createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })

function signIn(roles: string[] = []) {
  const auth = useAuthenticationStore()
  auth.isAuthenticated = true
  auth.userProfile.roles = roles
}

/** Mounts `component` as the current visitor sees it and returns the text on screen. */
async function textOf(component: Component) {
  const r = router()
  await r.push('/')
  useLayoutStateStore().mobileNavMenu.setTrue()
  wrapper = mount(component, {
    attachTo: document.body,
    global: {
      plugins: [i18n, r, ElementPlus],
      provide: { [SITE as symbol]: mainSite },
      stubs: { transition: false },
    },
  })
  await flushPromises()
  return document.body.textContent ?? ''
}

const header = () => wrapper!.findAll('.primary-link').map((link) => link.text())
const footer = () => wrapper!.findAll('.footer-link').map((link) => link.text())

describe('navigation on the main site', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    http.get.mockReset()
  })

  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  it("has the main site's icon beside its name in the header", async () => {
    await textOf(TopNavigation)

    expect(wrapper!.get('img.brand-mark').attributes('src')).toBe('/brand/main/favicon.svg')
  })

  it('offers a signed-out visitor the workbench and the house planner', async () => {
    await textOf(TopNavigation)

    expect(header()).toEqual([t('nav.workbench'), t('nav.house')])
  })

  it('adds the account tools once signed in', async () => {
    signIn()
    await textOf(TopNavigation)
    expect(header()).toEqual([t('nav.workbench'), t('nav.house'), t('nav.budget'), t('nav.camera')])
  })

  it('offers an owner nothing extra: their tools are on admin.awense.com', async () => {
    signIn(['SYSTEM_R5'])
    await textOf(TopNavigation)
    expect(header()).toEqual([t('nav.workbench'), t('nav.house'), t('nav.budget'), t('nav.camera')])
    wrapper!.unmount()

    await textOf(FooterNavigation)
    expect(footer()).not.toContain('Admin')
  })

  it('lists the three sites and the home link in the footer', async () => {
    await textOf(FooterNavigation)

    expect(footer()).toEqual([
      t('nav.wedding'),
      t('nav.house'),
      t('nav.budget'),
      t('footer.links.home'),
      t('footer.links.profile'),
      t('footer.links.privacy'),
    ])
    expect(mainSite.useLinks().value.modules.map((link) => link.path)).toEqual([
      'https://wedding.awense.com',
      'https://house.awense.com',
      'https://budget.awense.com',
    ])
    expect(wrapper!.get('.brand-tagline').text()).toBe(t('footer.tagline'))
  })

  it.each([
    ['header', TopNavigation],
    ['menu', MobileNavigation],
  ])('has no way into the guestbook from the %s', async (_, component) => {
    signIn(['SYSTEM_R5'])
    const text = await textOf(component)

    expect(text).toContain(t('nav.house'))
    expect(text).not.toMatch(/guestbook|wedding/i)
  })

  it.each([
    ['en', ['Wedding', 'Budget', 'House']],
    ['zh', ['婚礼', '预算', '房屋']],
  ] as const)('links to each site from the home page (%s)', async (locale, titles) => {
    i18n.global.locale.value = locale
    await textOf(HomeView)

    const cards = wrapper!.findAll('a.tile')
    expect(cards.map((card) => card.get('.tile-title').text())).toEqual(titles)
    expect(cards.map((card) => card.attributes('href'))).toEqual([
      'https://wedding.awense.com',
      'https://budget.awense.com',
      'https://house.awense.com',
    ])
  })

  it('has its House entry and phone tab point at the house site', () => {
    expect(mainSite.tabs.find((tab) => tab.key === 'house')?.path).toBe('https://house.awense.com')
  })
})
