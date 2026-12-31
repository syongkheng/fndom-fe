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
import { SITE } from '@shared/site'

const t = (key: string) => i18n.global.t(key)
const dialog = () => document.querySelector<HTMLElement>('.delete-account-dialog')!
const field = () =>
  dialog().querySelector<HTMLInputElement>('#delete-account-password, #delete-account-code')!
const button = (key: string) =>
  [...dialog().querySelectorAll('button')].find((b) => b.textContent?.trim() === t(key))!
const alertText = () => dialog().querySelector('[role="alert"]')?.textContent?.trim()
const httpError = (status: number, code?: string) =>
  Object.assign(new Error('failed'), { response: { status, data: { data: { code } } } })

let wrapper: VueWrapper | undefined
let now = 1_000_000

const CODE = '123456'

/** A check answer: `book(3, 'to_couple')`; `notes` above 0 with the account as the couple. */
const book = (
  id: number,
  outcome: string,
  secretNoteCount = 0,
  isCouple = secretNoteCount > 0,
) => ({
  id,
  title: `Book ${id}`,
  secretNoteCount,
  isCouple,
  outcome,
})
const guestbooks = (...list: ReturnType<typeof book>[]) =>
  http.get.mockResolvedValue({ data: { data: { guestbooks: list } } })

/** Answers each step's POST; `failure` is what the named one throws. */
function answerPosts(failure?: { at: string; error: unknown }) {
  http.post.mockImplementation((url: string) => {
    if (failure && url === failure.at) return Promise.reject(failure.error)
    return Promise.resolve({ data: { data: { resendInSeconds: 60 } } })
  })
}

async function open(brand: 'main' | 'wedding' = 'main') {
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
    global: {
      plugins: [i18n, ElementPlus],
      stubs: { transition: false },
      provide: { [SITE as symbol]: { brand } },
    },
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

/** Past the moment in which a press is taken for the double tap that opened the dialog or a step. */
const settle = () => (now += 600)

/** The password step, done: the dialog then asks for the code. */
async function toCodeStep() {
  settle()
  await type('Str0ng!pass')
  await submit()
  settle()
}

describe('DeleteAccountDialog', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    vi.spyOn(Date, 'now').mockImplementation(() => now)
    http.post.mockReset()
    answerPosts()
    http.get.mockReset()
    guestbooks()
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

  it('asks for the password, then the emailed code; on success forgets the session and leaves', async () => {
    const store = await open()
    expect(http.get.mock.calls).toEqual([[ApiRoute.PROFILE.DELETE_ACCOUNT_CHECK]])
    StorageUtils.set(StorageKey.SS_API_KEY, 'ss_test')
    const visit = StorageUtils.getVisitorSessionId()
    store.form.email = 'demo@example.com'
    store.form.password = 'Str0ng!pass'
    await toCodeStep()

    expect(dialog().textContent).toContain(t('profile.delete.codeSent'))
    expect(field().autocomplete).toBe('one-time-code')
    expect(field().inputMode).toBe('numeric')
    await type(CODE)
    await submit()

    expect(http.post.mock.calls).toEqual([
      [ApiRoute.PROFILE.DELETE_ACCOUNT_CODE, { password: 'Str0ng!pass' }],
      [ApiRoute.PROFILE.DELETE_ACCOUNT, { password: 'Str0ng!pass', code: CODE }],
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
    ['a wrong password', httpError(401, 'invalid_login_credentials'), 'wrongPassword'],
    ['too many tries', httpError(429), 'tooMany'],
    ['an owner', httpError(403, 'forbidden_access'), 'ownerBlocked'],
    ['no verified email', httpError(400, 'no_verified_email'), 'noEmail'],
    ['mail that failed', httpError(502, 'step_up_send_failed'), 'sendFailed'],
    ['a server error', httpError(500), 'failed'],
  ])('stays on the password after %s', async (_name, error, key) => {
    await open()
    answerPosts({ at: ApiRoute.PROFILE.DELETE_ACCOUNT_CODE, error })
    await toCodeStep()
    expect(alertText()).toBe(t(`profile.delete.${key}`))
    expect(field().type).toBe('password')
  })

  it.each([
    ['a wrong code', httpError(400, 'invalid_step_up_code'), 'profile.delete.wrongCode'],
    ['an expired code', httpError(400, 'code_expired'), 'profile.delete.codeExpired'],
    ['a spent code', httpError(429, 'max_verify_attempts'), 'profile.delete.codeTooManyTries'],
    ['a server error', httpError(500), 'profile.delete.failed'],
    ['no network', Object.assign(new Error('x'), { request: {} }), 'auth.errors.network'],
  ])('stays open and signed in after %s', async (_name, error, key) => {
    const store = await open()
    StorageUtils.set(StorageKey.SS_API_KEY, 'ss_test')
    answerPosts({ at: ApiRoute.PROFILE.DELETE_ACCOUNT, error })
    await toCodeStep()
    await type(CODE)
    await submit()

    expect(alertText()).toBe(t(key))
    expect(wrapper!.props('modelValue')).toBe(true)
    expect(store.isAuthenticated).toBe(true)
    expect(StorageUtils.get(StorageKey.SS_API_KEY)).toBe('ss_test')
    expect(landing).not.toHaveBeenCalled()
  })

  it('needs a password, then six digits', async () => {
    await open()
    settle()
    await submit()
    expect(alertText()).toBe(t('profile.delete.passwordRequired'))
    expect(http.post).not.toHaveBeenCalled()
    await toCodeStep()
    await type('12345')
    await submit()
    expect(alertText()).toBe(t('profile.delete.codeRequired'))
    expect(http.post).toHaveBeenCalledOnce()
  })

  it('offers another code once the countdown ends', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
    await open()
    await toCodeStep()
    const resend = () =>
      [...dialog().querySelectorAll('button')].find((b) =>
        b.textContent?.trim().startsWith('Send another code'),
      )!
    expect(resend().disabled).toBe(true)
    expect(resend().textContent).toContain('60s')
    await vi.advanceTimersByTimeAsync(60_000)
    expect(resend().disabled).toBe(false)
    resend().click()
    await flushPromises()
    expect(http.post).toHaveBeenCalledTimes(2)
    expect(resend().disabled).toBe(true)
    vi.useRealTimers()
  })

  it('goes on to the code when one was sent moments ago', async () => {
    await open()
    answerPosts({
      at: ApiRoute.PROFILE.DELETE_ACCOUNT_CODE,
      error: httpError(429, 'step_up_cooldown'),
    })
    await toCodeStep()
    expect(field().id).toBe('delete-account-code')
    expect(alertText()).toBe(t('profile.delete.cooldown'))
  })

  it('names each guestbook and what becomes of it, with no tick when there are no secret notes', async () => {
    guestbooks(book(1, 'to_couple'), book(2, 'deleted'), book(3, 'couple_email_removed', 4, false))
    await open()
    const text = dialog().textContent
    for (const [title, outcome] of [
      ['Book 1', 'to_couple'],
      ['Book 2', 'deleted'],
      ['Book 3', 'couple_email_removed'],
    ]) {
      expect(text).toContain(title)
      expect(text).toContain(t(`profile.delete.outcome.${outcome}`))
    }
    expect(text).not.toContain(t('profile.delete.notes.title'))
    expect(dialog().querySelector('input[type="checkbox"]')).toBeNull()
  })

  it.each([
    ['main', 'https://wedding.awense.com/guestbook/7'],
    ['wedding', '/guestbook/7'],
  ] as const)(
    'on the %s site, reminds the couple to export and sends nothing without the tick',
    async (brand, href) => {
      guestbooks(book(7, 'deleted', 3))
      await open(brand)
      expect(dialog().textContent).toContain('secret notes: 3')
      expect(dialog().querySelector('a')!.getAttribute('href')).toBe(href)
      expect(dialog().querySelector('a')!.target).toBe('_blank')
      settle()
      await type('Str0ng!pass')
      await submit()
      expect(alertText()).toBe(t('profile.delete.tickNeeded'))
      expect(http.post).not.toHaveBeenCalled()

      dialog().querySelector<HTMLInputElement>('input[type="checkbox"]')!.click()
      await flushPromises()
      await submit()
      expect(http.post).toHaveBeenCalledOnce()
    },
  )

  it('lets nothing through until the guestbooks could be checked', async () => {
    http.get.mockRejectedValueOnce(httpError(500))
    await open()
    expect(alertText()).toBe(t('profile.delete.checkFailed'))
    expect(button('profile.delete.sendCode').disabled).toBe(true)
    settle()
    await type('Str0ng!pass')
    await submit()
    expect(http.post).not.toHaveBeenCalled()

    button('profile.delete.retry').click()
    await flushPromises()
    expect(button('profile.delete.sendCode').disabled).toBe(false)
  })

  it('ignores a press in the first half second of each step, and a second one while busy', async () => {
    await open()
    await type('Str0ng!pass')
    await submit()
    expect(http.post).not.toHaveBeenCalled()

    settle()
    await submit()
    await type(CODE)
    // the step just changed under the finger
    await submit()
    expect(http.post).toHaveBeenCalledOnce()

    let answer!: (value: unknown) => void
    http.post.mockReturnValue(new Promise((resolve) => (answer = resolve)))
    settle()
    await submit()
    await submit()
    expect(http.post).toHaveBeenCalledTimes(2)
    expect(button('profile.delete.cancel').disabled).toBe(true)
    answer({ data: {} })
    await flushPromises()
    expect(landing).toHaveBeenCalledOnce()
  })

  it('starts over when reopened', async () => {
    await open()
    await toCodeStep()
    await wrapper!.setProps({ modelValue: false })
    await wrapper!.setProps({ modelValue: true })
    await flushPromises()
    expect(field().type).toBe('password')
    expect(field().value).toBe('')
    expect(alertText()).toBeUndefined()
    expect(http.get).toHaveBeenCalledTimes(2)
  })
})
