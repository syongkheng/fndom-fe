import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import { useAuthenticationStore } from '@shared/stores/authentication'
import { ApiRoute } from '@shared/constants/ApiRoute'
import HomeView from '@/components/views/home/HomeView.vue'
import { adminSite } from '@/site'
import { useAnalyticsStore } from '@/stores/analytics'

const t = (key: string) => i18n.global.t(key)
let wrapper: VueWrapper | undefined

function signIn(roles: string[] = []) {
  const auth = useAuthenticationStore()
  auth.isAuthenticated = true
  auth.userProfile.roles = roles
}

const home = () => {
  wrapper = mount(HomeView, {
    global: { plugins: [i18n, ElementPlus], stubs: { RouterLink: RouterLinkStub } },
  })
  return wrapper
}

const cards = () => wrapper!.findAllComponents(RouterLinkStub).map((link) => link.props('to'))

describe('admin site', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    http.get.mockReset()
    http.post.mockReset()
  })

  afterEach(() => wrapper?.unmount())

  it('asks a signed-out visitor to sign in', () => {
    home()
    expect(wrapper!.text()).toContain(t('admin.home.signIn'))
    expect(cards()).toEqual([])
  })

  it('tells anyone who is not the owner that they have no access, and calls nothing', () => {
    signIn(['TRAVEL_R5'])
    home()
    expect(wrapper!.text()).toContain(t('admin.home.noAccess'))
    expect(cards()).toEqual([])
    expect(http.get).not.toHaveBeenCalled()
    expect(http.post).not.toHaveBeenCalled()
  })

  it('shows the owner the tools', () => {
    signIn(['SYSTEM_R5'])
    home()
    expect(cards()).toEqual([
      '/logs',
      '/users',
      '/analytics',
      '/domains',
      '/telegram-log-subscriptions',
      '/tg-image',
      '/analytics-access',
    ])
  })

  it('asks for the roles after signing in through the dialog, and nothing else', async () => {
    http.post.mockResolvedValue({
      data: { data: { exist: true, roles: ['SYSTEM_R5'], username: 'boss' } },
    })
    signIn()
    adminSite.onAuthChange!(true)
    await flushPromises()

    expect(http.post.mock.calls.map((call) => call[0])).toEqual([
      ApiRoute.AUTHENTICATE.TOKEN_VERIFICATION,
    ])
    expect(useAuthenticationStore().userProfile.roles).toEqual(['SYSTEM_R5'])
    expect(http.get).not.toHaveBeenCalled()
  })

  it('forgets the dashboards on sign-out', () => {
    useAnalyticsStore().systems = [{ key: 'fndom' } as never]
    adminSite.onAuthChange!(false)
    expect(useAnalyticsStore().systems).toEqual([])
  })
})
