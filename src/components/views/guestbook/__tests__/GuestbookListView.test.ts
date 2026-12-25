import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/interceptors/HttpClient', () => ({ default: http }))
const site = vi.hoisted(() => ({ wedding: false }))
vi.mock('@/constants/Site', () => ({
  get IS_WEDDING() {
    return site.wedding
  },
}))

import GuestbookListView from '../GuestbookListView.vue'
import { useAuthenticationStore } from '@/stores/authentication'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import { useLayoutStateStore } from '@/stores/layoutState'

const t = (key: string) => i18n.global.t(key)

const book = {
  id: 5,
  title: 'Mei & Jun',
  tableCount: 12,
  isOpen: true,
  isPaused: false,
  guestCount: 1,
  messageCount: 1,
  createdAt: 0,
}
const list = { data: { data: { guestbooks: [book], maxGuestbooks: 5 } } }

let wrapper: VueWrapper | undefined

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/')
  wrapper = mount(GuestbookListView, { global: { plugins: [i18n, router, ElementPlus] } })
  await flushPromises()
  return wrapper
}

describe('GuestbookListView', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    site.wedding = true
    http.get.mockReset().mockResolvedValue(list)
  })

  afterEach(() => wrapper?.unmount())

  it('introduces itself to a signed-out visitor and offers sign-in, without a popup', async () => {
    const page = await open()

    expect(page.text()).toContain(t('guestbook.admin.intro'))
    expect(page.text()).toContain(t('guestbook.admin.signIn'))
    expect(page.find('form').exists()).toBe(false)
    expect(page.find('[role="status"]').exists()).toBe(false)
    expect(http.get).not.toHaveBeenCalled()
    expect(useLayoutStateStore().loginDialog.isVisible).toBe(false)

    await page.get('.signin button').trigger('click')
    expect(useLayoutStateStore().loginDialog.isVisible).toBe(true)
  })

  it('loads once signed in and clears everything on sign-out', async () => {
    const page = await open()
    const auth = useAuthenticationStore()

    auth.isAuthenticated = true
    await flushPromises()
    expect(http.get).toHaveBeenCalledTimes(1)
    expect(page.findAll('.book')).toHaveLength(1)
    await page.get('form input').setValue('Half-typed title')

    auth.isAuthenticated = false
    await flushPromises()
    expect(page.findAll('.book')).toHaveLength(0)
    expect(page.text()).toContain(t('guestbook.admin.signIn'))
    expect(useGuestbookAdminStore().guestbooks).toEqual([])

    auth.isAuthenticated = true
    await flushPromises()
    expect((page.get('form input').element as HTMLInputElement).value).toBe('')
  })

  it('drops a list that arrives after signing out', async () => {
    let answer = (_: unknown) => {}
    http.get.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    const auth = useAuthenticationStore()
    auth.isAuthenticated = true
    await open()

    auth.isAuthenticated = false
    await flushPromises()
    answer(list)
    await flushPromises()

    expect(useGuestbookAdminStore().guestbooks).toEqual([])
  })

  it('has a back button on the main site only', async () => {
    useAuthenticationStore().isAuthenticated = true
    expect((await open()).find('.page-back').exists()).toBe(false)
    wrapper!.unmount()

    site.wedding = false
    expect((await open()).find('.page-back').exists()).toBe(true)
  })
})
