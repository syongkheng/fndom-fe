import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import { ApiRoute } from '@shared/constants/ApiRoute'
import DomainsView from '@/components/views/domains/DomainsView.vue'

const t = (key: string, named?: Record<string, unknown>) => i18n.global.t(key, named ?? {})
let wrapper: VueWrapper | undefined

const domain = (name: string, over: object = {}) => ({
  name,
  hostname: `${name}.awense.com`,
  locked: false,
  vercel: 'verified',
  cloudflare: 'ok',
  ...over,
})

let list: object
const listing = (over: object = {}) => ({
  configured: true,
  missing: [],
  apex: 'awense.com',
  lockedNames: ['www', 'api', 'admin'],
  domains: [domain('api', { locked: true }), domain('couple')],
  ...over,
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/domains')
  wrapper = mount(DomainsView, {
    attachTo: document.body,
    global: { plugins: [i18n, router, ElementPlus], stubs: { transition: false } },
  })
  await flushPromises()
}

const button = (text: string) =>
  [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!

async function submit(name: string) {
  await wrapper!.find('.add input').setValue(name)
  await wrapper!.find('form').trigger('submit')
  await flushPromises()
}

describe('DomainsView', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    list = listing()
    localStorage.clear()
    http.get.mockReset()
    http.post.mockReset()
    http.get.mockImplementation(async () => ({ data: { data: list } }))
  })

  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
    vi.useRealTimers()
  })

  it('lists each subdomain, with no remove button on a locked one', async () => {
    await open()
    const rows = wrapper!.findAll('.domain')
    expect(rows.map((r) => r.find('.hostname').text())).toEqual([
      'api.awense.com',
      'couple.awense.com',
    ])
    expect(rows[0]!.find('.remove').exists()).toBe(false)
    expect(rows[0]!.text()).toContain(t('admin.domains.locked'))
    expect(rows[1]!.find('.remove').exists()).toBe(true)
  })

  it('refuses a reserved or malformed name without asking the server', async () => {
    await open()
    for (const [name, error] of [
      ['', 'empty'],
      ['Admin', 'locked'],
      ['_x', 'locked'],
      ['a.b', 'format'],
      ['-a', 'format'],
    ]) {
      await submit(name!)
      expect(wrapper!.find('.add .error').text(), name).toBe(t(`admin.domains.errors.${error}`))
    }
    expect(http.post).not.toHaveBeenCalled()
  })

  it('shows a half-done add and retries it', async () => {
    await open()
    http.post.mockResolvedValueOnce({
      data: {
        data: {
          name: 'amy',
          hostname: 'amy.awense.com',
          vercel: 'done',
          cloudflare: 'failed',
        },
      },
    })
    await submit('Amy')
    expect(http.post).toHaveBeenLastCalledWith(ApiRoute.ADMIN.DOMAINS, { name: 'amy' })
    expect(wrapper!.find('.outcome').text()).toContain(
      t('admin.domains.outcome.addUnfinished', { host: 'amy.awense.com' }),
    )

    http.post.mockResolvedValueOnce({
      data: {
        data: { name: 'amy', hostname: 'amy.awense.com', vercel: 'done', cloudflare: 'done' },
      },
    })
    await wrapper!.find('.retry-change').trigger('click')
    await flushPromises()
    expect(wrapper!.find('.outcome h2').text()).toBe(
      t('admin.domains.outcome.addDone', { host: 'amy.awense.com' }),
    )
    expect(wrapper!.find('.retry-change').exists()).toBe(false)
  })

  it('removes only after the name is typed and a pause', async () => {
    http.post.mockResolvedValue({
      data: {
        data: {
          name: 'couple',
          hostname: 'couple.awense.com',
          vercel: 'done',
          cloudflare: 'done',
        },
      },
    })
    await open()
    await wrapper!.find('.remove').trigger('click')
    await flushPromises()
    const confirm = button(t('admin.domains.confirmRemove'))
    const input = document.body.querySelector<HTMLInputElement>('.confirm-remove input')!
    const type = async (value: string) => {
      input.value = value
      input.dispatchEvent(new Event('input'))
      await flushPromises()
    }

    await type('coup')
    vi.advanceTimersByTime(500)
    await flushPromises()
    expect(confirm.disabled).toBe(true)
    confirm.click()
    expect(http.post).not.toHaveBeenCalled()

    await type('couple')
    confirm.click()
    await flushPromises()
    expect(http.post).toHaveBeenCalledExactlyOnceWith(ApiRoute.ADMIN.DELETE_DOMAIN('couple'), {})
  })

  it('says what to configure', async () => {
    list = listing({ configured: false, missing: ['VERCEL_TOKEN'], domains: [] })
    await open()
    expect(wrapper!.find('.not-configured').text()).toContain('VERCEL_TOKEN')
    expect(wrapper!.find('form').exists()).toBe(false)
  })

  it('offers a retry when loading fails, and says so when there is nothing', async () => {
    http.get.mockRejectedValueOnce({ response: { status: 502 } })
    await open()
    expect(wrapper!.text()).toContain(t('admin.domains.loadFailed'))

    list = listing({ domains: [] })
    button(t('admin.domains.retry')).click()
    await flushPromises()
    expect(wrapper!.text()).toContain(t('admin.domains.empty'))
  })

  const answer = (vercel: string, cloudflare: string) => ({
    data: { data: { name: 'couple', hostname: 'couple.awense.com', vercel, cloudflare } },
  })

  /** Types the name into the open dialog, waits out the pause and confirms. */
  const confirmRemoval = async () => {
    const input = document.body.querySelector<HTMLInputElement>('.confirm-remove input')!
    input.value = 'couple'
    input.dispatchEvent(new Event('input'))
    vi.advanceTimersByTime(500)
    await flushPromises()
    button(t('admin.domains.confirmRemove')).click()
    await flushPromises()
  }

  it('finishes a half-done removal by removing, even after a reload', async () => {
    http.post.mockResolvedValue(answer('failed', 'done'))
    await open()
    await wrapper!.find('.remove').trigger('click')
    await flushPromises()
    await confirmRemoval()

    wrapper!.unmount()
    document.body.innerHTML = ''
    list = listing({ domains: [domain('couple', { cloudflare: 'missing' })] })
    await open()
    expect(wrapper!.find('.finish').text()).toBe(t('admin.domains.finish.remove'))

    http.post.mockClear()
    http.post.mockResolvedValue(answer('done', 'done'))
    await wrapper!.find('.finish').trigger('click')
    await flushPromises()
    // the same typed confirmation as any other removal
    expect(http.post).not.toHaveBeenCalled()
    await confirmRemoval()
    expect(http.post).toHaveBeenCalledExactlyOnceWith(ApiRoute.ADMIN.DELETE_DOMAIN('couple'), {})
    expect(wrapper!.find('.finish').text()).toBe(t('admin.domains.finish.add'))
  })

  it('finishes a half-done add by adding', async () => {
    list = listing({ domains: [domain('couple', { cloudflare: 'missing' })] })
    http.post.mockResolvedValue(answer('done', 'done'))
    await open()
    await wrapper!.find('.finish').trigger('click')
    await flushPromises()
    expect(http.post).toHaveBeenCalledExactlyOnceWith(ApiRoute.ADMIN.DOMAINS, { name: 'couple' })
  })

  it('doesn’t call a kept record or an unverified domain done', async () => {
    list = listing({ domains: [] })
    await open()
    for (const [vercel, cloudflare] of [
      ['unverified', 'skipped'],
      ['skipped', 'kept'],
    ]) {
      http.post.mockResolvedValueOnce(answer(vercel!, cloudflare!))
      await submit('couple')
      expect(wrapper!.find('.outcome h2').text()).toBe(
        t('admin.domains.outcome.addUnfinished', { host: 'couple.awense.com' }),
      )
    }
  })
})
