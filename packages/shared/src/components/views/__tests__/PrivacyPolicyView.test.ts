import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import ElementPlus from 'element-plus'
import { i18n } from '@shared/i18n'
import en from '@shared/locales/en'
import zh from '@shared/locales/zh'

const push = vi.hoisted(() => vi.fn())
vi.mock('vue-router', () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn(), resolve: (r: unknown) => ({ href: String(r) }) }),
  useRoute: () => ({ path: '/privacy', query: {}, params: {} }),
}))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: { get: vi.fn(), post: vi.fn(), delete: vi.fn() } }))

import PrivacyPolicyView from '../PrivacyPolicyView.vue'

/** Flatten a nested message object to dotted leaf keys. */
function leafKeys(obj: unknown, prefix = ''): string[] {
  if (typeof obj !== 'object' || obj === null) return [prefix]
  return Object.entries(obj).flatMap(([k, v]) => leafKeys(v, prefix ? `${prefix}.${k}` : k))
}

const missingKeys: string[] = []

describe('PrivacyPolicyView', () => {
  let wrapper: VueWrapper

  beforeEach(() => {
    missingKeys.length = 0
    i18n.global.setMissingHandler((_locale, key) => {
      missingKeys.push(key)
      return key
    })
  })
  afterEach(() => {
    i18n.global.setMissingHandler(null)
    i18n.global.locale.value = 'en'
    wrapper?.unmount()
    document.body.innerHTML = ''
  })

  it.each(['en', 'zh'] as const)('renders every section in %s with no missing i18n keys', (locale) => {
    i18n.global.locale.value = locale
    wrapper = mount(PrivacyPolicyView, { global: { plugins: [i18n, ElementPlus] } })

    expect(missingKeys).toEqual([])
    const messages = (locale === 'en' ? en : zh).privacy
    expect(wrapper.get('h1.privacy-title').text()).toBe(messages.title)
    expect(wrapper.text()).toContain(messages.lastUpdated)
    expect(wrapper.text()).not.toContain('privacy.')

    const headings = wrapper.findAll('.privacy-section h2').map((h) => h.text())
    const sectionIds = Object.keys(messages.sections) as (keyof typeof messages.sections)[]
    expect(headings).toHaveLength(sectionIds.length)
    sectionIds.forEach((id, i) => {
      expect(headings[i]).toBe(`${i + 1}. ${messages.sections[id].title}`)
    })

    // Every paragraph/list item defined in the locale for a section is actually rendered.
    for (const id of sectionIds) {
      for (const [part, value] of Object.entries(messages.sections[id])) {
        if (part === 'title') continue
        expect(wrapper.text(), `${locale} sections.${id}.${part}`).toContain(value)
      }
    }
  })

  it('renders the contact form only inside the last (contact) section, collapsed', () => {
    wrapper = mount(PrivacyPolicyView, { global: { plugins: [i18n, ElementPlus] } })
    const sections = wrapper.findAll('.privacy-section')
    const withForm = sections.filter((s) => s.find('button.contact-reveal').exists())
    expect(withForm).toHaveLength(1)
    expect(withForm[0]).toBe(sections[sections.length - 1])
    expect(wrapper.find('form').exists()).toBe(false)
  })
})

describe('privacy locale keys', () => {
  it('en and zh define exactly the same privacy.* keys', () => {
    expect(leafKeys(zh.privacy).sort()).toEqual(leafKeys(en.privacy).sort())
  })

  it('no privacy.* string is empty in either locale', () => {
    for (const msgs of [en.privacy, zh.privacy]) {
      for (const key of leafKeys(msgs)) {
        const value = key.split('.').reduce<any>((o, k) => o[k], msgs)
        expect(typeof value === 'string' && value.trim().length > 0, key).toBe(true)
      }
    }
  })

  it('interpolation placeholders match between en and zh', () => {
    expect(zh.privacy.contactForm.sentBody).toContain('{email}')
    expect(zh.privacy.contactForm.errors.messageTooShort).toContain('{min}')
  })

  it('footer.links.privacy exists in both locales', () => {
    expect(en.footer.links.privacy).toBeTruthy()
    expect(zh.footer.links.privacy).toBeTruthy()
  })
})

describe('/privacy wiring', () => {
  const read = (rel: string) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8')

  it('router registers a public /privacy route to PrivacyPolicyView without a guard', () => {
    const src = read('../../../router/sharedRoutes.ts')
    const block = src.match(/\{[^{}]*path: '\/privacy'[^{}]*\}/)
    expect(block, '/privacy route block').not.toBeNull()
    expect(block![0]).toContain("name: 'privacy'")
    expect(block![0]).toContain('PrivacyPolicyView.vue')
    expect(block![0]).not.toMatch(/beforeEnter|Guard/)
  })

  it('footer links to /privacy with the localized label', () => {
    const src = read('../../navigations/FooterNavigation.vue')
    expect(src).toMatch(/redirectToTop\('\/privacy'\)[^<]*>\{\{ t\('footer\.links\.privacy'\) \}\}/)
  })
})

describe('privacy wording — 7-day logs, masking, no heartbeat', () => {
  afterEach(() => {
    i18n.global.locale.value = 'en'
    document.body.innerHTML = ''
  })

  it('analytics section has no p2 (heartbeat paragraph) in either locale', () => {
    for (const msgs of [en.privacy, zh.privacy]) {
      expect(msgs.sections.analytics).not.toHaveProperty('p2')
      expect(Object.keys(msgs.sections.analytics).sort()).toEqual(['i1', 'i2', 'i3', 'i4', 'i5', 'p1', 'p3', 'p4', 'title'])
    }
  })

  it.each(['en', 'zh'] as const)('rendered %s page no longer mentions a heartbeat', (locale) => {
    i18n.global.locale.value = locale
    const w = mount(PrivacyPolicyView, { global: { plugins: [i18n, ElementPlus] } })
    expect(w.text()).not.toMatch(/heartbeat|心跳/i)
    expect(w.text()).not.toMatch(/30 seconds|30 秒/)
    w.unmount()
  })

  it('retention says server logs are kept for 7 days, in both locales', () => {
    expect(en.privacy.sections.retention.p1).toMatch(/Server logs are kept for 7 days/)
    expect(zh.privacy.sections.retention.p1).toContain('服务器日志保留 7 天')
  })

  it('analytics p3 says request contents are never logged and personal details are masked, in both locales', () => {
    expect(en.privacy.sections.analytics.p3).toMatch(/never the contents of what you send/)
    expect(en.privacy.sections.analytics.p3).toMatch(/masked/)
    expect(zh.privacy.sections.analytics.p3).toContain('遮盖')
  })
})

describe('privacy wording — operator recovery of secret notes', () => {
  it('says the site can recover them with consent, records it and tells the couple', () => {
    const { p3, p7 } = en.privacy.sections.guestbook
    expect(p3).toMatch(/With the couple’s consent/)
    expect(p3).toMatch(/every recovery is recorded and the couple are told/)
    expect(p7).toMatch(/proof of consent/)
    expect(p7).toMatch(/does not remove these records/)
    expect(zh.privacy.sections.guestbook.p3).toContain('经新人同意')
    expect(zh.privacy.sections.guestbook.p3).toContain('每次恢复都有记录')
    expect(zh.privacy.sections.guestbook.p7).toContain('都不会删除这些记录')
  })
})
