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
import { ApiRoute } from '@shared/constants/ApiRoute'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useLayoutStateStore } from '@shared/stores/layoutState'
import HomeView from '@/components/views/home/HomeView.vue'
import { mainSite } from '@/site'
import { useAnalyticsStore } from '@/stores/analytics'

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

  it('offers a signed-out visitor the workbench and the house planner', async () => {
    await textOf(TopNavigation)

    expect(header()).toEqual([t('nav.workbench'), t('nav.house')])
  })

  it('adds the account tools once signed in, and analytics only with a dashboard to show', async () => {
    signIn()
    await textOf(TopNavigation)
    const tools = [t('nav.workbench'), t('nav.house'), t('nav.budget'), t('nav.camera')]
    expect(header()).toEqual(tools)

    useAnalyticsStore().systems = [{ key: 'fnd', name: 'Fnd' } as never]
    await flushPromises()
    expect(header()).toEqual([...tools, t('nav.analytics')])
  })

  it('shows Admin to an admin, in the header and the footer', async () => {
    signIn(['SYSTEM_R5'])
    await textOf(TopNavigation)
    expect(header().at(-1)).toBe(t('nav.admin'))
    wrapper!.unmount()

    await textOf(FooterNavigation)
    expect(footer()).toContain(t('nav.admin'))
  })

  it('lists the modules and the home link in the footer', async () => {
    await textOf(FooterNavigation)

    expect(footer()).toEqual([
      t('nav.house'),
      t('nav.budget'),
      t('footer.links.home'),
      t('footer.links.profile'),
      t('footer.links.privacy'),
    ])
    expect(wrapper!.get('.brand-tagline').text()).toBe(t('footer.tagline'))
  })

  it.each([
    ['header', TopNavigation],
    ['menu', MobileNavigation],
    ['footer', FooterNavigation],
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

  it('loads the analytics dashboards on sign-in and forgets them on sign-out', async () => {
    const systems = [{ key: 'fnd', name: 'Fnd' }]
    http.get.mockResolvedValue({ data: { data: systems } })

    mainSite.onAuthChange!(true)
    await flushPromises()
    expect(http.get).toHaveBeenCalledWith(ApiRoute.ANALYTICS.SYSTEMS)
    expect(useAnalyticsStore().systems).toEqual(systems)

    mainSite.onAuthChange!(false)
    expect(useAnalyticsStore().systems).toEqual([])
  })
})
