import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { reactive } from 'vue'
import { i18n } from '@shared/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
const landing = vi.hoisted(() => vi.fn())
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))
vi.mock('@shared/hooks/useNav', () => ({ useNav: () => ({ redirectToLanding: landing }) }))
vi.mock('@shared/analytics/events', () => ({ Analytics: { authLogout: vi.fn() } }))
const route = reactive({ name: 'home' as string })
vi.mock('vue-router', () => ({ useRoute: () => route }))

import ConsentDialog from '../ConsentDialog.vue'
import en from '@shared/locales/en'
import zh from '@shared/locales/zh'
import { ApiRoute } from '@shared/constants/ApiRoute'
import { PRIVACY_POLICY_VERSION } from '@shared/constants/Privacy'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useLayoutStateStore } from '@shared/stores/layoutState'

const t = (key: string) => i18n.global.t(key)
const dialog = () => document.querySelector<HTMLElement>('.consent-dialog')
const box = () => dialog()!.querySelector<HTMLInputElement>('input[type="checkbox"]')!
const buttons = () => [...dialog()!.querySelectorAll('button')]

let wrapper: VueWrapper | undefined

async function open(consented: boolean | null, signedIn = true) {
  const store = useAuthenticationStore()
  wrapper = mount(ConsentDialog, {
    attachTo: document.body,
    global: { plugins: [i18n, ElementPlus], stubs: { transition: false } },
  })
  store.isAuthenticated = signedIn
  store.consented = consented
  await flushPromises()
  return store
}

async function submit() {
  dialog()!
    .querySelector('form')!
    .dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

describe('ConsentDialog', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    route.name = 'home'
    http.post.mockReset()
    http.post.mockResolvedValue({ data: {} })
    landing.mockReset()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.body.innerHTML = ''
  })

  it.each([
    ['the server says nothing (older backend)', null, true],
    ['consent is on record', true, true],
    ['nobody is signed in', false, false],
  ] as const)('stays away when %s', async (_name, consented, signedIn) => {
    await open(consented, signedIn)
    expect(dialog()).toBeNull()
  })

  it('stays off the policy page, so it can be read first', async () => {
    route.name = 'privacy'
    await open(false)
    expect(dialog()).toBeNull()
  })

  it('waits for the sign-in dialog to close', async () => {
    useLayoutStateStore().loginDialog.setTrue()
    await open(false)
    expect(dialog()).toBeNull()

    useLayoutStateStore().loginDialog.setFalse()
    await flushPromises()
    expect(dialog()).not.toBeNull()
  })

  it('cannot be closed, and records nothing until ticked', async () => {
    const store = await open(false)
    expect(dialog()!.textContent).toContain(t('consent.dialogTitle'))
    expect(dialog()!.querySelector('.el-dialog__headerbtn')).toBeNull()
    expect(box().checked).toBe(false)
    await submit()
    expect(http.post).not.toHaveBeenCalled()
    expect(dialog()!.querySelector('[role="alert"]')!.textContent).toContain(t('consent.required'))

    box().click()
    await flushPromises()
    await submit()
    expect(http.post).toHaveBeenCalledWith(ApiRoute.AUTHENTICATE.CONSENT, {
      consentVersion: PRIVACY_POLICY_VERSION,
    })
    expect(store.consented).toBe(true)
    expect(store.isAuthenticated).toBe(true)
  })

  it('stays and says so when it could not be saved', async () => {
    http.post.mockRejectedValue(Object.assign(new Error('500'), { response: { data: {} } }))
    const store = await open(false)
    box().click()
    await flushPromises()
    await submit()
    expect(dialog()!.textContent).toContain(t('auth.errors.unknown'))
    expect(store.consented).toBe(false)
  })

  it('can sign out instead', async () => {
    const store = await open(false)
    buttons()
      .find((b) => b.textContent!.includes(t('consent.signOut')))!
      .click()
    await flushPromises()
    expect(store.isAuthenticated).toBe(false)
    expect(store.consented).toBeNull()
    expect(landing).toHaveBeenCalled()
  })

  it('takes consented from a session answer only when it is there', () => {
    const store = useAuthenticationStore()
    store.readConsent({ consented: false })
    expect(store.consented).toBe(false)
    store.readConsent({ username: 'old server' } as { consented?: unknown })
    expect(store.consented).toBeNull()
  })

  it('names the same date in the policy in both languages as the version it sends', () => {
    const date = new Date(`${PRIVACY_POLICY_VERSION}T00:00:00Z`)
    const long = (locale: string) =>
      new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(date)
    expect(en.privacy.lastUpdated).toContain(long('en-GB'))
    expect(zh.privacy.lastUpdated.replace(/\s/g, '')).toContain(long('zh-CN'))
  })
})
