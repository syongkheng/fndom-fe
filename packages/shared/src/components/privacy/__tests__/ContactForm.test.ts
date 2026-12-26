import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { i18n } from '@shared/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import ContactForm from '../ContactForm.vue'
import en from '@shared/locales/en'
import zh from '@shared/locales/zh'
import { ApiRoute } from '@shared/constants/ApiRoute'
import { PRIVACY_POLICY_VERSION } from '@shared/constants/Privacy'
import {
  CONTACT_EMAIL_MAX_LENGTH,
  CONTACT_MESSAGE_MAX_LENGTH,
  CONTACT_MESSAGE_MIN_LENGTH,
} from '@shared/constants/ContactLimits'

const t = (key: string, named?: Record<string, unknown>) =>
  named ? i18n.global.t(key, named) : i18n.global.t(key)
const httpError = (status: number, data: unknown = {}) =>
  Object.assign(new Error(`HTTP ${status}`), { request: {}, response: { status, data } })
const networkError = () => Object.assign(new Error('Network Error'), { request: {} })

const VALID_MESSAGE = 'Please delete my account and every piece of data tied to it.'

let wrapper: VueWrapper

function mountForm() {
  wrapper = mount(ContactForm, {
    attachTo: document.body,
    // Element Plus renders field errors inside a <transition-group>, which test-utils stubs by default.
    global: { plugins: [i18n, ElementPlus], stubs: { transition: false, 'transition-group': false } },
  })
  return wrapper
}

async function openForm() {
  mountForm()
  await wrapper.get('button.contact-reveal').trigger('click')
  await wrapper.get('.contact-gate input[type="checkbox"]').setValue(true)
  await flushPromises()
  await consentBox().setValue(true)
}

async function fill(email: string, message: string, website = '') {
  await wrapper.get('input[type="email"]').setValue(email)
  await wrapper.get('textarea').setValue(message)
  if (website) await wrapper.get('input[name="website"]').setValue(website)
}

const consentBox = () => wrapper.get('.contact-consent input[type="checkbox"]')

async function submit() {
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

/** Element Plus debounces the field error state (~100ms) before rendering the message. */
async function fieldErrors() {
  await vi.waitFor(() => expect(wrapper.find('.el-form-item__error').exists()).toBe(true))
  return wrapper.findAll('.el-form-item__error').map((e) => e.text())
}

const errorText = () => wrapper.find('.contact-error').text()

describe('ContactForm — friction gates', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'en'
    http.post.mockReset()
  })
  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  it('starts collapsed behind the reveal link, with no form or gate rendered', () => {
    mountForm()
    expect(wrapper.get('button.contact-reveal').text()).toBe(t('privacy.contactForm.reveal'))
    expect(wrapper.get('button.contact-reveal').attributes('type')).toBe('button')
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('.contact-gate').exists()).toBe(false)
  })

  it('reveal shows the acknowledgement gate but still no fields', async () => {
    mountForm()
    await wrapper.get('button.contact-reveal').trigger('click')
    expect(wrapper.find('button.contact-reveal').exists()).toBe(false)
    expect(wrapper.get('.contact-gate').text()).toContain(t('privacy.contactForm.gateBody'))
    expect(wrapper.get('.contact-gate').text()).toContain(t('privacy.contactForm.gateConfirm'))
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('input[type="email"]').exists()).toBe(false)
  })

  it('ticking the acknowledgement shows the email/message fields and the honeypot', async () => {
    await openForm()
    expect(wrapper.find('.contact-gate').exists()).toBe(false)
    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.get('input[type="email"]').attributes('maxlength')).toBe(String(CONTACT_EMAIL_MAX_LENGTH))
    expect(wrapper.get('textarea').attributes('maxlength')).toBe(String(CONTACT_MESSAGE_MAX_LENGTH))
    const honeypot = wrapper.get('.contact-honeypot')
    expect(honeypot.attributes('aria-hidden')).toBe('true')
    expect(honeypot.get('input[name="website"]').attributes('tabindex')).toBe('-1')
  })
})

describe('ContactForm — copy', () => {
  afterEach(() => {
    i18n.global.locale.value = 'en'
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  // vue-i18n treats `@` as linked-message syntax, so a raw 'you@example.com' fails to compile
  // and doesn't render as written; it needs to be written as "you{'@'}example.com".
  it.each(['en', 'zh'] as const)('compiles every contact-form message without errors in %s', async (locale) => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      i18n.global.locale.value = locale
      await openForm()
      expect(wrapper.get('input[type="email"]').attributes('placeholder')).toBe('you@example.com')
      const compileErrors = errorSpy.mock.calls
        .map((args) => String(args[0]))
        .filter((m) => m.includes('Message compilation error'))
      expect(compileErrors).toEqual([])
    } finally {
      errorSpy.mockRestore()
    }
  })

  // In production builds vue-i18n throws on a message compile error instead of logging it,
  // so the form would fail to render after the acknowledgement checkbox.
  it('renders the fields in a production build', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    try {
      await openForm()
      expect(wrapper.find('input[type="email"]').exists()).toBe(true)
      expect(wrapper.get('input[type="email"]').attributes('placeholder')).toBe('you@example.com')
    } finally {
      vi.unstubAllEnvs()
    }
  })
})

describe('ContactForm — validation', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'en'
    http.post.mockReset()
  })
  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  it('does not POST and shows required errors when both fields are empty', async () => {
    await openForm()
    await submit()
    expect(http.post).not.toHaveBeenCalled()
    await vi.waitFor(() => expect(wrapper.findAll('.el-form-item__error')).toHaveLength(2))
    expect(await fieldErrors()).toEqual([
      t('privacy.contactForm.errors.emailRequired'),
      t('privacy.contactForm.errors.messageRequired'),
    ])
  })

  it('rejects an invalid email', async () => {
    await openForm()
    await fill('not-an-email', VALID_MESSAGE)
    await submit()
    expect(http.post).not.toHaveBeenCalled()
    expect(await fieldErrors()).toEqual([t('privacy.contactForm.errors.emailInvalid')])
  })

  it('rejects a whitespace-only message as required', async () => {
    await openForm()
    await fill('a@b.co', '      ')
    await submit()
    expect(http.post).not.toHaveBeenCalled()
    expect(await fieldErrors()).toEqual([t('privacy.contactForm.errors.messageRequired')])
  })

  it(`rejects a message shorter than ${CONTACT_MESSAGE_MIN_LENGTH} characters (after trimming)`, async () => {
    await openForm()
    // 29 real chars padded with whitespace: still too short once trimmed
    await fill('a@b.co', `   ${'x'.repeat(CONTACT_MESSAGE_MIN_LENGTH - 1)}   `)
    await submit()
    expect(http.post).not.toHaveBeenCalled()
    expect(await fieldErrors()).toEqual([
      t('privacy.contactForm.errors.messageTooShort', { min: CONTACT_MESSAGE_MIN_LENGTH }),
    ])
  })

  it(`accepts a message of exactly ${CONTACT_MESSAGE_MIN_LENGTH} characters`, async () => {
    http.post.mockResolvedValue({ data: {} })
    await openForm()
    await fill('a@b.co', 'y'.repeat(CONTACT_MESSAGE_MIN_LENGTH))
    await submit()
    expect(http.post).toHaveBeenCalledTimes(1)
  })
})

describe('ContactForm — submission', () => {
  beforeEach(() => {
    i18n.global.locale.value = 'en'
    http.post.mockReset()
  })
  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  it('asks for consent with an unticked box, and sends nothing without it', async () => {
    http.post.mockResolvedValue({ data: {} })
    await openForm()
    await consentBox().setValue(false)
    await fill('a@b.co', VALID_MESSAGE)
    expect(wrapper.find('.contact-consent [role="alert"]').exists()).toBe(false)
    expect(wrapper.get('button[type="submit"]').attributes('disabled')).toBeUndefined()
    await submit()
    expect(http.post).not.toHaveBeenCalled()
    expect(wrapper.get('.contact-consent [role="alert"]').text()).toBe(t('consent.required'))
    expect(consentBox().attributes('aria-invalid')).toBe('true')

    await consentBox().setValue(true)
    expect(wrapper.find('.contact-consent [role="alert"]').exists()).toBe(false)
    await submit()
    expect(http.post).toHaveBeenCalledTimes(1)
  })

  it('POSTs trimmed email/message plus the honeypot to the contact route', async () => {
    http.post.mockResolvedValue({ data: {} })
    await openForm()
    await fill('  a@b.co  ', `  ${VALID_MESSAGE}  `)
    await submit()
    expect(http.post).toHaveBeenCalledTimes(1)
    expect(http.post).toHaveBeenCalledWith(ApiRoute.CONTACT.MESSAGE, {
      email: 'a@b.co',
      message: VALID_MESSAGE,
      website: '',
      consentVersion: PRIVACY_POLICY_VERSION,
    })
    expect(ApiRoute.CONTACT.MESSAGE).toBe('/contact/message')
  })

  it('passes a filled honeypot through untouched (the backend drops it)', async () => {
    http.post.mockResolvedValue({ data: {} })
    await openForm()
    await fill('a@b.co', VALID_MESSAGE, 'http://spam.example')
    await submit()
    expect(http.post.mock.calls[0][1]).toMatchObject({ website: 'http://spam.example' })
  })

  it('on success replaces the form with the sent message and offers no "send another"', async () => {
    http.post.mockResolvedValue({ data: {} })
    await openForm()
    await fill(' a@b.co ', VALID_MESSAGE)
    await submit()
    const sent = wrapper.get('.contact-sent')
    expect(sent.attributes('role')).toBe('status')
    expect(sent.text()).toContain(t('privacy.contactForm.sentTitle'))
    expect(sent.text()).toContain(t('privacy.contactForm.sentBody', { email: 'a@b.co' }))
    expect(wrapper.find('form').exists()).toBe(false)
    expect(wrapper.find('.contact-gate').exists()).toBe(false)
    expect(wrapper.find('button').exists()).toBe(false)
  })

  it('ignores a second submit while the first request is in flight', async () => {
    let resolve!: (v: unknown) => void
    http.post.mockReturnValue(new Promise((r) => (resolve = r)))
    await openForm()
    await fill('a@b.co', VALID_MESSAGE)
    await submit()
    expect(wrapper.get('button[type="submit"]').text()).toBe(t('privacy.contactForm.sending'))
    await submit()
    expect(http.post).toHaveBeenCalledTimes(1)
    resolve({ data: {} })
    await flushPromises()
    expect(wrapper.find('.contact-sent').exists()).toBe(true)
  })

  it.each([
    ['429 rate limit', () => httpError(429), 'privacy.contactForm.errors.tooMany'],
    ['network failure (no response)', () => networkError(), 'privacy.contactForm.errors.network'],
    [
      '400 invalid_request_email',
      () => httpError(400, { data: { code: 'invalid_request_email' } }),
      'privacy.contactForm.errors.emailInvalid',
    ],
    ['400 other code', () => httpError(400, { data: { code: 'invalid_request_message' } }), 'privacy.contactForm.errors.failed'],
    [
      '400 consent_required',
      () => httpError(400, { data: { code: 'consent_required' } }),
      'consent.stale',
    ],
    ['500 server error', () => httpError(500), 'privacy.contactForm.errors.failed'],
  ])('maps %s to the right message and keeps the form for retry', async (_name, makeErr, key) => {
    http.post.mockRejectedValue(makeErr())
    await openForm()
    await fill('a@b.co', VALID_MESSAGE)
    await submit()
    expect(wrapper.get('.contact-error').attributes('role')).toBe('alert')
    expect(errorText()).toBe(t(key))
    expect(wrapper.find('.contact-sent').exists()).toBe(false)
    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.get('button[type="submit"]').text()).toBe(t('privacy.contactForm.send'))
  })

  it('clears the previous error on a successful retry', async () => {
    http.post.mockRejectedValueOnce(httpError(500)).mockResolvedValueOnce({ data: {} })
    await openForm()
    await fill('a@b.co', VALID_MESSAGE)
    await submit()
    expect(errorText()).toBe(t('privacy.contactForm.errors.failed'))
    await submit()
    expect(http.post).toHaveBeenCalledTimes(2)
    expect(wrapper.find('.contact-error').exists()).toBe(false)
    expect(wrapper.find('.contact-sent').exists()).toBe(true)
  })

  it('renders zh copy when the locale is zh', async () => {
    i18n.global.locale.value = 'zh'
    http.post.mockRejectedValue(httpError(429))
    await openForm()
    await fill('a@b.co', VALID_MESSAGE)
    await submit()
    expect(errorText()).toBe(i18n.global.t('privacy.contactForm.errors.tooMany'))
    expect(errorText()).toBe(zh.privacy.contactForm.errors.tooMany)
    expect(errorText()).not.toBe(en.privacy.contactForm.errors.tooMany)
  })
})
