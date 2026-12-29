import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import GuestbookListView from '../GuestbookListView.vue'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import { useLayoutStateStore } from '@shared/stores/layoutState'
import { PRIVACY_POLICY_VERSION } from '@shared/constants/Privacy'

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
    // jsdom cannot draw: the signed-out page's picture is left blank
    HTMLCanvasElement.prototype.getContext = () => null
    http.get.mockReset().mockResolvedValue(list)
  })

  afterEach(() => {
    wrapper?.unmount()
    i18n.global.setMissingHandler(null)
    i18n.global.locale.value = 'en'
  })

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

  it.each(['en', 'zh'] as const)(
    'tells a signed-out visitor what the guestbook is and how to start (%s)',
    async (locale) => {
      const missing: string[] = []
      i18n.global.setMissingHandler((_locale, key) => void missing.push(key))
      i18n.global.locale.value = locale
      const page = await open()

      expect(page.get('h1').text()).toBe(t('guestbook.landing.title'))
      expect(page.findAll('.landing-feature')).toHaveLength(4)
      expect(page.findAll('.landing-steps li')).toHaveLength(3)
      expect(page.findAll('.landing-facts li')).toHaveLength(2)
      expect(missing).toEqual([])

      const demo = page.get('a.demo')
      expect(demo.attributes('href')).toBe('/guestbook/wall?demo&show')
      expect(demo.attributes('target')).toBe('_blank')

      await page.get('button.create').trigger('click')
      expect(useLayoutStateStore().loginDialog.isVisible).toBe(true)
    },
  )

  it('takes a signed-in host straight to their guestbooks, without the explanation', async () => {
    useAuthenticationStore().isAuthenticated = true
    const page = await open()

    expect(page.find('.landing').exists()).toBe(false)
    expect(page.findAll('.book')).toHaveLength(1)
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

  it('has no back button: this is the site’s home page', async () => {
    useAuthenticationStore().isAuthenticated = true
    expect((await open()).find('.page-back').exists()).toBe(false)
  })

  it('creates only with the couple’s email and a ticked consent', async () => {
    useAuthenticationStore().isAuthenticated = true
    http.post.mockReset().mockResolvedValue({ data: { data: { id: 9 } } })
    const page = await open()
    const submit = async () => {
      await page.get('form').trigger('submit')
      await flushPromises()
    }
    await page.get('form input').setValue('Ours')
    const consent = page.get<HTMLInputElement>('.consent-box')
    expect(consent.element.checked).toBe(false)

    await submit()
    expect(page.text()).toContain(t('guestbook.admin.coupleEmailNeeded'))
    expect(page.text()).toContain(t('consent.required'))
    expect(http.post).not.toHaveBeenCalled()

    await page.get('input[type="email"]').setValue('  couple@example.com ')
    await submit()
    expect(http.post).not.toHaveBeenCalled()

    await consent.setValue(true)
    await submit()
    expect(http.post).toHaveBeenCalledWith('/guestbook/admin/events', {
      title: 'Ours',
      tableCount: 10,
      consentVersion: PRIVACY_POLICY_VERSION,
      isCouple: false,
      coupleEmail: 'couple@example.com',
    })
  })

  it('asks no email of the couple themselves', async () => {
    useAuthenticationStore().isAuthenticated = true
    http.post.mockReset().mockResolvedValue({ data: { data: { id: 9 } } })
    const page = await open()
    await page.get('form input').setValue('Ours')
    await page.get('.new-check input').setValue(true)
    expect(page.find('input[type="email"]').exists()).toBe(false)
    await page.get('.consent-box').setValue(true)
    await page.get('form').trigger('submit')
    await flushPromises()
    expect(http.post.mock.calls[0]![1]).toMatchObject({ isCouple: true })
    expect(http.post.mock.calls[0]![1]).not.toHaveProperty('coupleEmail')
  })
})
