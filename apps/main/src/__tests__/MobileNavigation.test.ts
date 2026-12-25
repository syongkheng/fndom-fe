import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))
vi.mock('@shared/analytics/events', () => ({ Analytics: { authLogout: vi.fn() } }))

import MobileNavigation from '@shared/components/navigations/MobileNavigation.vue'
import { SITE } from '@shared/site'
import { mainSite } from '@/site'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useLayoutStateStore } from '@shared/stores/layoutState'
import { useThemeStore } from '@shared/stores/theme'

const t = (key: string) => i18n.global.t(key)
const Page = { template: '<div />' }

let wrapper: VueWrapper | undefined

async function openMenu(signedIn: boolean, path = '/') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: ['/', '/camera', '/profile'].map((p) => ({
      path: p,
      component: Page,
    })),
  })
  await router.push(path)
  useAuthenticationStore().isAuthenticated = signedIn
  useLayoutStateStore().mobileNavMenu.setTrue()
  wrapper = mount(MobileNavigation, {
    attachTo: document.body,
    global: {
      plugins: [i18n, router, ElementPlus],
      provide: { [SITE as symbol]: mainSite },
      stubs: { transition: false },
    },
  })
  await flushPromises()
  return router
}

const byText = (selector: string, text: string) =>
  [...document.querySelectorAll<HTMLElement>(selector)].find((el) => el.textContent?.includes(text))

describe('MobileNavigation', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    localStorage.clear()
    http.post.mockReset().mockResolvedValue({})
  })

  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  it('renders pages as links, marks the current one and names the dialog', async () => {
    await openMenu(true, '/camera')

    const camera = byText('a.menu-item', t('nav.camera'))!
    expect(camera.getAttribute('href')).toBe('/camera')
    expect(camera.getAttribute('aria-current')).toBe('page')
    expect(byText('a.menu-item', t('nav.workbench'))!.hasAttribute('aria-current')).toBe(false)
    expect(byText('a.menu-item', t('nav.profile'))!.getAttribute('href')).toBe('/profile')
    expect(document.querySelector('.menu-index')!.getAttribute('aria-hidden')).toBe('true')
    expect(byText('button.menu-item', t('nav.login'))).toBeUndefined()

    const labelledBy = document.querySelector('[role="dialog"]')!.getAttribute('aria-labelledby')!
    expect(document.getElementById(labelledBy)!.textContent).toBe(t('nav.menuTitle'))
  })

  it('navigates from a link and closes the menu', async () => {
    const router = await openMenu(true)

    byText('a.menu-item', t('nav.camera'))!.click()
    await flushPromises()

    expect(router.currentRoute.value.path).toBe('/camera')
    expect(useLayoutStateStore().mobileNavMenu.isVisible).toBe(false)
  })

  it.each([
    ['nav.house', 'https://house.awense.com'],
    ['nav.budget', 'https://budget.awense.com'],
  ])('links to another site (%s) by its full address', async (label, address) => {
    await openMenu(true)

    const link = byText('a.menu-item', t(label))!
    expect(link.getAttribute('href')).toBe(address)
    expect(link.hasAttribute('aria-current')).toBe(false)
  })

  it('opens the login dialog only after the menu has closed', async () => {
    await openMenu(false)
    const layout = useLayoutStateStore()

    byText('button.menu-item', t('nav.login'))!.click()
    expect(layout.mobileNavMenu.isVisible).toBe(false)
    expect(layout.loginDialog.isVisible).toBe(false)

    await vi.waitFor(() => expect(layout.loginDialog.isVisible).toBe(true))
  })

  it('logs out and closes the menu', async () => {
    await openMenu(true)

    byText('button.menu-item', t('nav.logout'))!.click()
    await flushPromises()

    expect(useAuthenticationStore().isAuthenticated).toBe(false)
    expect(useLayoutStateStore().mobileNavMenu.isVisible).toBe(false)
  })

  it('switches language and theme without closing the menu', async () => {
    await openMenu(false)
    const theme = useThemeStore()
    const wasDark = theme.isDark
    const zh = byText('.lang-btn', '中')!

    expect(zh.getAttribute('aria-pressed')).toBe('false')
    zh.click()
    document.querySelector<HTMLElement>('.menu-theme')!.click()
    await flushPromises()

    expect(i18n.global.locale.value).toBe('zh')
    expect(zh.getAttribute('aria-pressed')).toBe('true')
    expect(theme.isDark).toBe(!wasDark)
    expect(useLayoutStateStore().mobileNavMenu.isVisible).toBe(true)
  })
})
