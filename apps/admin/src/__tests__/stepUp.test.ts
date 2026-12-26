import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import ElementPlus from 'element-plus'
import { AxiosError, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { i18n } from '@/i18n'
import HttpClient from '@shared/interceptors/HttpClient'
import { ApiRoute } from '@shared/constants/ApiRoute'
import { useAuthenticationStore } from '@shared/stores/authentication'
import UnlockView from '@/components/views/unlock/UnlockView.vue'
import { installStepUp, STEP_UP_HEADER } from '@/interceptors/stepUp'
import { adminSite } from '@/site'
import { useStepUpStore } from '@/stores/stepUp'
import { safeRedirect } from '@/utilities/redirect'

const t = (key: string, named?: object) => i18n.global.t(key, named ?? {})

/** The API, answering at the transport, so the real interceptors run. */
let requests: InternalAxiosRequestConfig[] = []
let answers: Record<string, [number, unknown] | 'offline'> = {}
const adapter: AxiosAdapter = async (config) => {
  requests.push(config)
  const answer = answers[config.url!] ?? [200, {}]
  if (answer === 'offline') throw new AxiosError('offline', 'ERR_NETWORK', config, {})
  const [status, data] = answer
  const response = { config, status, statusText: '', headers: {}, data }
  if (status >= 400) throw new AxiosError('failed', 'ERR', config, {}, response)
  return response
}
HttpClient.defaults.adapter = adapter

const failure = (status: number, code: string): [number, unknown] => [status, { data: { code } }]
const SENT: [number, unknown] = [200, { data: { sent: true, resendInSeconds: 60 } }]
const token = (): [number, unknown] => [
  200,
  { data: { token: 'step-up-token', expiresAt: Date.now() + 3_600_000 } },
]

let router: Router
let wrapper: VueWrapper | undefined

async function start(address = '/unlock?redirect=%2Fusers%3Fa%3D1') {
  const page = { template: '<div />' }
  router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: page },
      { path: '/unlock', name: 'unlock', component: page, meta: { ownerOnly: true } },
      { path: '/users', component: page, meta: { ownerOnly: true } },
    ],
  })
  await router.push(address)
}

const proxy = {
  get currentRoute() {
    return router.currentRoute
  },
  replace: (to: Parameters<Router['replace']>[0]) => router.replace(to),
} as Router
// installed once, like in main.ts: they reach the router of whichever test is running
installStepUp(proxy)

function signIn(username = 'boss') {
  const auth = useAuthenticationStore()
  auth.isAuthenticated = true
  auth.userProfile = { username, roles: ['SYSTEM_R5'] }
}

async function unlock() {
  answers[ApiRoute.ADMIN.STEP_UP_VERIFY] = token()
  await useStepUpStore().verifyCode('123456')
}

const sentHeader = () => requests.at(-1)!.headers.get(STEP_UP_HEADER)

beforeEach(() => {
  setActivePinia(createPinia())
  i18n.global.locale.value = 'en'
  requests = []
  answers = { [ApiRoute.ADMIN.STEP_UP_REQUEST]: SENT }
  signIn()
})

afterEach(() => {
  wrapper?.unmount()
  vi.useRealTimers()
})

describe('safeRedirect', () => {
  it('keeps a path inside the app', () => {
    for (const path of ['/', '/logs?requestId=req_1', '/analytics/fndom', '/unlocked']) {
      expect(safeRedirect(path)).toBe(path)
    }
  })

  it('sends anything else home', () => {
    const bad = [
      undefined,
      ['/users'],
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '/\t/evil.example',
      'javascript:alert(1)',
      'users',
      '/unlock?redirect=/users',
    ]
    for (const value of bad) expect(safeRedirect(value), String(value)).toBe('/')
  })
})

describe('the step-up token', () => {
  it('goes with requests to our API, and nowhere else', async () => {
    await start()
    await unlock()
    await HttpClient.get(ApiRoute.ADMIN.LIST_USERS)
    expect(sentHeader()).toBe('step-up-token')

    for (const url of [
      'https://elsewhere.example/x',
      '//elsewhere.example/x',
      'http://api.test.invalid.evil.example/x',
    ]) {
      await HttpClient.get(url)
      expect(sentHeader(), url).toBeFalsy()
    }
  })

  it('is kept in memory only', async () => {
    await start()
    await unlock()
    const stored = JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie])
    expect(stored).not.toContain('step-up-token')

    // a reload is a new pinia
    setActivePinia(createPinia())
    signIn()
    expect(useStepUpStore().activeToken()).toBe('')
  })

  it('is dropped at sign-out, is no use to another account, and expires', async () => {
    await start()
    await unlock()
    signIn('someone-else')
    expect(useStepUpStore().activeToken()).toBe('')
    signIn()
    expect(useStepUpStore().activeToken()).toBe('step-up-token')

    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 3_600_001 })
    expect(useStepUpStore().activeToken()).toBe('')
    vi.useRealTimers()

    adminSite.onAuthChange!(false)
    expect(useStepUpStore().activeToken()).toBe('')
  })

  it('is dropped, and a new code asked for, when the API says so', async () => {
    await start('/users')
    await unlock()
    answers[ApiRoute.ADMIN.LIST_USERS] = failure(403, 'forbidden_access')
    await HttpClient.get(ApiRoute.ADMIN.LIST_USERS).catch(() => {})
    expect(useStepUpStore().activeToken()).toBe('step-up-token')

    answers[ApiRoute.ADMIN.LIST_USERS] = failure(403, 'admin_step_up_required')
    await expect(HttpClient.get(ApiRoute.ADMIN.LIST_USERS)).rejects.toThrow()
    await flushPromises()
    expect(useStepUpStore().activeToken()).toBe('')
    expect(router.currentRoute.value.fullPath).toBe('/unlock?redirect=/users')
  })
})

describe('UnlockView', () => {
  async function open() {
    await start()
    wrapper = mount(UnlockView, { global: { plugins: [i18n, router, ElementPlus] } })
  }
  const press = async (label: string) => {
    const button = wrapper!.findAll('button').find((b) => b.text() === label)!
    await button.trigger('click')
    await flushPromises()
  }
  const type = async (code: string) => {
    const cells = wrapper!.findAll('.otp-cell')
    for (const [i, digit] of [...code].entries()) await cells[i]!.setValue(digit)
    await flushPromises()
  }
  const alert = () => wrapper!.find('[role="alert"]')
  const error = (key: string) => t(`admin.unlock.errors.${key}`)

  it('sends nothing until asked, then unlocks with the code and goes back', async () => {
    await open()
    expect(requests).toEqual([])
    await press(t('admin.unlock.send'))
    expect(requests.map((r) => r.url)).toEqual([ApiRoute.ADMIN.STEP_UP_REQUEST])
    expect(wrapper!.text()).toContain(t('admin.unlock.resendIn', { seconds: 60 }))

    answers[ApiRoute.ADMIN.STEP_UP_VERIFY] = token()
    await type('123456')
    expect(JSON.parse(requests.at(-1)!.data)).toEqual({ code: '123456' })
    expect(router.currentRoute.value.fullPath).toBe('/users?a=1')
  })

  it.each([
    [400, 'invalid_step_up_code', 'wrong'],
    [400, 'code_expired', 'expired'],
    [429, 'max_verify_attempts', 'tooManyTries'],
    [429, 'too_many_requests', 'tooManyChecks'],
    [500, 'unknown', 'failed'],
  ])(
    'says what went wrong with a code (%i %s) and empties the boxes',
    async (status, code, key) => {
      await open()
      await press(t('admin.unlock.send'))
      answers[ApiRoute.ADMIN.STEP_UP_VERIFY] = failure(status, code)
      await type('000000')
      expect(alert().text()).toBe(error(key))
      expect((wrapper!.find('.otp-cell').element as HTMLInputElement).value).toBe('')
      expect(useStepUpStore().activeToken()).toBe('')
    },
  )

  it('lets a new code be sent once the wait is over', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    await open()
    await press(t('admin.unlock.send'))
    vi.advanceTimersByTime(60_000)
    await flushPromises()
    await press(t('admin.unlock.resend'))
    expect(requests).toHaveLength(2)
  })

  it.each([
    [502, 'step_up_send_failed', 'sendFailed'],
    [400, 'step_up_no_email', 'noEmail'],
  ])('keeps the send button when no code went out (%i %s)', async (status, code, key) => {
    answers[ApiRoute.ADMIN.STEP_UP_REQUEST] = failure(status, code)
    await open()
    await press(t('admin.unlock.send'))
    expect(alert().text()).toBe(error(key))
    expect(wrapper!.find('.otp-cell').exists()).toBe(false)
    expect(wrapper!.text()).toContain(t('admin.unlock.send'))
  })

  it('keeps the boxes when a resend fails, as the earlier code still works', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] })
    await open()
    await press(t('admin.unlock.send'))
    vi.advanceTimersByTime(60_000)
    await flushPromises()
    answers[ApiRoute.ADMIN.STEP_UP_REQUEST] = failure(502, 'step_up_send_failed')
    await press(t('admin.unlock.resend'))
    expect(alert().text()).toBe(error('sendFailed'))
    expect(wrapper!.findAll('.otp-cell')).toHaveLength(6)
  })

  it('says when the server can’t be reached', async () => {
    answers[ApiRoute.ADMIN.STEP_UP_REQUEST] = 'offline'
    await open()
    await press(t('admin.unlock.send'))
    expect(alert().text()).toBe(error('network'))
  })

  it.each([
    ['step_up_cooldown', 'cooldown'],
    ['too_many_requests', 'tooManySends'],
  ])('offers the boxes when a code is already on its way (%s)', async (code, key) => {
    answers[ApiRoute.ADMIN.STEP_UP_REQUEST] = failure(429, code)
    await open()
    await press(t('admin.unlock.send'))
    expect(alert().text()).toBe(error(key))
    expect(wrapper!.findAll('.otp-cell')).toHaveLength(6)
  })
})
