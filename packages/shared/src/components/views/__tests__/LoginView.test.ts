import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { i18n } from '@shared/i18n'
import { SITE } from '@shared/site'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))
vi.mock('vue-router', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useRoute: () => ({ path: '/', query: {}, params: {} }),
}))
vi.mock('@shared/analytics/events', () => ({
  Analytics: { authLogin: vi.fn(), authRegister: vi.fn(), authVerified: vi.fn(), authLogout: vi.fn() },
}))

import LoginView from '../LoginView.vue'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useLayoutStateStore } from '@shared/stores/layoutState'
import { PRIVACY_POLICY_VERSION } from '@shared/constants/Privacy'

const t = (key: string) => i18n.global.t(key)
const httpError = (status: number) =>
  Object.assign(new Error(`HTTP ${status}`), { request: {}, response: { status, data: {} } })

async function submitEmail(email: string) {
  useLayoutStateStore().loginDialog.isVisible = true
  const wrapper = mount(LoginView, {
    attachTo: document.body,
    global: {
      plugins: [i18n, ElementPlus],
      // only the brand matters to the dialog
      provide: { [SITE as symbol]: { brand: 'wedding' } },
      stubs: { transition: false },
    },
  })
  const store = useAuthenticationStore()
  store.form.email = email
  await flushPromises()
  // el-dialog teleports to body
  document.querySelector('.login-dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }))
  await flushPromises()
  return { wrapper, store }
}

const errorText = () => document.querySelector('.login-dialog .error-text')?.textContent?.trim()

describe('LoginView — email (preflight) step', () => {
  let wrapper: VueWrapper | undefined

  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    http.post.mockReset()
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.body.innerHTML = ''
  })

  it("shows the site's own icon beside the name", async () => {
    http.post.mockResolvedValue({ data: { data: { exist: true } } })
    const r = await submitEmail('a@b.co')
    wrapper = r.wrapper
    const logo = document.querySelector('.login-dialog .dlg-logo')!
    expect(logo.getAttribute('src')).toBe('/brand/wedding/favicon.svg')
  })

  it('moves to the login step when the account exists', async () => {
    http.post.mockResolvedValue({ data: { data: { exist: true } } })
    const r = await submitEmail('a@b.co')
    wrapper = r.wrapper
    expect(r.store.authenticationStep).toBe('login')
  })

  it('moves to the register step for a new email', async () => {
    http.post.mockResolvedValue({ data: { data: { exist: false } } })
    const r = await submitEmail('new@b.co')
    wrapper = r.wrapper
    expect(r.store.authenticationStep).toBe('register')
  })

  it('stays on the email step and shows the message when rate limited (429)', async () => {
    http.post.mockRejectedValue(httpError(429))
    const r = await submitEmail('a@b.co')
    wrapper = r.wrapper
    expect(r.store.authenticationStep).toBe('email')
    expect(errorText()).toBe(t('auth.errors.too_many_attempts'))
  })

  it('stays on the email step on a server error (500), not the register step', async () => {
    http.post.mockRejectedValue(httpError(500))
    const r = await submitEmail('a@b.co')
    wrapper = r.wrapper
    expect(r.store.authenticationStep).toBe('email')
    expect(errorText()).toBe(t('auth.errors.unknown'))
  })

  it('stays on the email step on a network error', async () => {
    http.post.mockRejectedValue(Object.assign(new Error('Network Error'), { request: {} }))
    const r = await submitEmail('a@b.co')
    wrapper = r.wrapper
    expect(r.store.authenticationStep).toBe('email')
    expect(errorText()).toBe(t('auth.errors.network'))
  })

  it('stays on the email step for an invalid email without calling the API', async () => {
    const r = await submitEmail('nope')
    wrapper = r.wrapper
    expect(r.store.authenticationStep).toBe('email')
    expect(http.post).not.toHaveBeenCalled()
  })
})

describe('LoginView — consent on the register step', () => {
  let wrapper: VueWrapper | undefined

  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    http.post.mockReset()
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.body.innerHTML = ''
  })

  const box = () => document.querySelector<HTMLInputElement>('.login-dialog input[type="checkbox"]')
  const send = async () => {
    document.querySelector('.login-dialog form')!.dispatchEvent(new Event('submit', { cancelable: true }))
    await flushPromises()
  }

  async function registerStep() {
    http.post.mockResolvedValueOnce({ data: { data: { exist: false } } })
    const r = await submitEmail('new@b.co')
    wrapper = r.wrapper
    r.store.form.username = 'Newbie'
    r.store.form.password = 'Str0ng!pass'
    await flushPromises()
    http.post.mockReset()
    return r.store
  }

  it('starts unticked, links to the policy in a new tab and will not register without the tick', async () => {
    const store = await registerStep()
    expect(box()!.checked).toBe(false)
    const link = document.querySelector('.login-dialog .consent-link')!
    expect(link.getAttribute('href')).toBe('/privacy')
    expect(link.getAttribute('target')).toBe('_blank')
    expect(document.querySelector('.login-dialog')!.textContent).not.toContain('Terms and Conditions')

    await send()
    expect(http.post).not.toHaveBeenCalled()
    expect(document.querySelector('.login-dialog [role="alert"]')!.textContent).toContain(t('consent.required'))
    expect(store.authenticationStep).toBe('register')
  })

  it('sends the policy version once ticked, and forgets the tick when closed', async () => {
    const store = await registerStep()
    http.post.mockResolvedValue({ data: { data: {} } })
    box()!.click()
    await flushPromises()
    await send()
    expect(http.post.mock.calls[0][1]).toMatchObject({ consentVersion: PRIVACY_POLICY_VERSION })

    store.resetForm()
    expect(store.form.consent).toBe(false)
  })

  it('shows no consent box or terms line on the login step', async () => {
    http.post.mockResolvedValue({ data: { data: { exist: true } } })
    const r = await submitEmail('a@b.co')
    wrapper = r.wrapper
    expect(box()).toBeNull()
    expect(document.querySelector('.login-dialog')!.textContent).not.toMatch(/you agree|Terms/)
  })
})
