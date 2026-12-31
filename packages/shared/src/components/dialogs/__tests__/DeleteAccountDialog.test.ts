import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { i18n } from '@shared/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
const landing = vi.hoisted(() => vi.fn())
const analytics = vi.hoisted(() => ({ authLogout: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))
vi.mock('@shared/hooks/useNav', () => ({ useNav: () => ({ redirectToTop: landing }) }))
vi.mock('@shared/analytics/events', () => ({ Analytics: analytics }))

import DeleteAccountDialog from '../DeleteAccountDialog.vue'
import en from '@shared/locales/en'
import zh from '@shared/locales/zh'
import { ApiRoute } from '@shared/constants/ApiRoute'
import { StorageKey, StorageUtils } from '@shared/utilities/StorageUtils'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useToast } from '@shared/composables/useToast'

const t = (key: string) => i18n.global.t(key)
const dialog = () => document.querySelector<HTMLElement>('.delete-account-dialog')!
const field = () => dialog().querySelector<HTMLInputElement>('input')!
const alertText = () => dialog().querySelector('[role="alert"]')?.textContent?.trim()
const httpError = (status: number, code?: string) =>
  Object.assign(new Error('failed'), { response: { status, data: { data: { code } } } })

let wrapper: VueWrapper | undefined
let now = 1_000_000

async function open() {
  const store = useAuthenticationStore()
  store.isAuthenticated = true
  store.consented = true
  store.userProfile = { username: 'demo', roles: [] }
  wrapper = mount(DeleteAccountDialog, {
    props: {
      modelValue: true,
      'onUpdate:modelValue': (v: unknown) => wrapper!.setProps({ modelValue: v as boolean }),
    },
    attachTo: document.body,
    global: { plugins: [i18n, ElementPlus], stubs: { transition: false } },
  })
  await flushPromises()
  return store
}

async function type(value: string) {
  field().value = value
  field().dispatchEvent(new Event('input'))
  await flushPromises()
}

async function submit() {
  dialog()
    .querySelector('form')!
    .dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
}

/** Past the moment in which a press is taken for the double tap that opened the dialog. */
const settle = () => (now += 600)

describe('DeleteAccountDialog', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    http.post.mockReset()
    http.post.mockResolvedValue({ data: { data: { deleted: true } } })
    landing.mockReset()
    analytics.authLogout.mockReset()
    localStorage.clear()
    sessionStorage.clear()
    useToast().toasts.value = []
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  it('says what goes and what stays', async () => {
    await open()
    const text = dialog().textContent
    for (const key of [
      'permanent',
      'removed1',
      'removed4',
      'kept1',
      'kept2',
      'kept3',
      'kept4',
      'kept5',
      'reuse',
    ]) {
      expect(text).toContain(t(`profile.delete.${key}`))
    }
    expect(field().type).toBe('password')
    expect(field().autocomplete).toBe('current-password')
  })

  it('has every string in both languages', () => {
    expect(Object.keys(zh.profile.delete)).toEqual(Object.keys(en.profile.delete))
  })

  it('on success forgets the session and the stored key, then leaves for the landing page', async () => {
    const store = await open()
    StorageUtils.set(StorageKey.SS_API_KEY, 'ss_test')
    const visit = StorageUtils.getVisitorSessionId()
    store.form.email = 'demo@example.com'
    store.form.password = 'Str0ng!pass'
    settle()
    await type('Str0ng!pass')
    await submit()

    expect(http.post.mock.calls).toEqual([
      [ApiRoute.PROFILE.DELETE_ACCOUNT, { password: 'Str0ng!pass' }],
    ])
    expect(store.isAuthenticated).toBe(false)
    expect(store.consented).toBeNull()
    expect(store.userProfile).toEqual({ username: '', roles: [] })
    expect([store.form.email, store.form.password]).toEqual(['', ''])
    expect(StorageUtils.get(StorageKey.SS_API_KEY)).toBeNull()
    expect(StorageUtils.getVisitorSessionId()).not.toBe(visit)
    // a sign-out event would tie this browser to the account again
    expect(analytics.authLogout).not.toHaveBeenCalled()
    expect(landing).toHaveBeenCalledExactlyOnceWith('/')
    expect(useToast().toasts.value.map((x) => x.message)).toEqual([t('profile.delete.done')])
    expect(wrapper!.props('modelValue')).toBe(false)
  })

  it.each([
    [
      'a wrong password',
      httpError(401, 'invalid_login_credentials'),
      'profile.delete.wrongPassword',
    ],
    ['too many tries', httpError(429), 'profile.delete.tooMany'],
    ['an owner', httpError(403, 'forbidden_access'), 'profile.delete.ownerBlocked'],
    ['a server error', httpError(500), 'profile.delete.failed'],
    ['no network', Object.assign(new Error('x'), { request: {} }), 'auth.errors.network'],
  ])('stays open and signed in after %s', async (_name, error, key) => {
    const store = await open()
    StorageUtils.set(StorageKey.SS_API_KEY, 'ss_test')
    http.post.mockRejectedValue(error)
    settle()
    await type('nope')
    await submit()

    expect(alertText()).toBe(t(key))
    expect(wrapper!.props('modelValue')).toBe(true)
    expect(store.isAuthenticated).toBe(true)
    expect(StorageUtils.get(StorageKey.SS_API_KEY)).toBe('ss_test')
    expect(landing).not.toHaveBeenCalled()
  })

  it('needs a password', async () => {
    await open()
    settle()
    await submit()
    expect(alertText()).toBe(t('profile.delete.passwordRequired'))
    expect(http.post).not.toHaveBeenCalled()
  })

  it('ignores a press in the first half second, and a second one while deleting', async () => {
    await open()
    let answer!: (value: unknown) => void
    http.post.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    await type('Str0ng!pass')
    await submit()
    expect(http.post).not.toHaveBeenCalled()

    settle()
    await submit()
    await submit()
    expect(http.post).toHaveBeenCalledOnce()
    const cancel = [...dialog().querySelectorAll('button')].find(
      (b) => b.textContent?.trim() === t('profile.delete.cancel'),
    )!
    expect(cancel.disabled).toBe(true)
    answer({ data: {} })
    await flushPromises()
    expect(landing).toHaveBeenCalledOnce()
  })

  it('forgets the typed password and the error when reopened', async () => {
    await open()
    http.post.mockRejectedValue(httpError(401, 'invalid_login_credentials'))
    settle()
    await type('nope')
    await submit()
    await wrapper!.setProps({ modelValue: false })
    await wrapper!.setProps({ modelValue: true })
    await flushPromises()
    expect(field().value).toBe('')
    expect(alertText()).toBeUndefined()
  })
})
