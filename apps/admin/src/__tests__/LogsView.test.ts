import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import { ApiRoute } from '@shared/constants/ApiRoute'
import LogsView from '@/components/views/logs/LogsView.vue'

const t = (key: string) => i18n.global.t(key)
let wrapper: VueWrapper | undefined

const log = (id: string) => ({
  t: 1_798_200_000_000,
  id,
  method: 'GET',
  path: '/applepay',
  status: 500,
  errorCode: null,
  ms: 12,
  ip: '1.2.3.4',
  error: 'Error: <img src=x onerror=alert(1)>',
})

let page: () => Promise<unknown>

async function open(address = '/logs') {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push(address)
  wrapper = mount(LogsView, { global: { plugins: [i18n, router, ElementPlus] } })
  await flushPromises()
}

const searches = () => http.get.mock.calls.filter((call) => call[0] === ApiRoute.ADMIN.REQUEST_LOGS)
const lastParams = () => searches().at(-1)![1].params

describe('LogsView', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    page = async () => ({ items: [log('req_abc')], nextCursor: null })
    http.get.mockReset()
    http.get.mockImplementation(async (url: string) => ({
      data: { data: url === ApiRoute.ADMIN.REQUEST_LOG_SUMMARY ? { days: [] } : await page() },
    }))
  })

  afterEach(() => {
    wrapper?.unmount()
    vi.useRealTimers()
  })

  it('shows errors first, and a row’s detail as plain text', async () => {
    await open()
    expect(lastParams()).toEqual({ status: 'errors' })

    await wrapper!.find('.log-row').trigger('click')
    expect(wrapper!.find('pre').text()).toBe('Error: <img src=x onerror=alert(1)>')
    expect(wrapper!.find('pre img').exists()).toBe(false)
  })

  it('names the signed-in user by their ID', async () => {
    page = async () => ({ items: [{ ...log('req_1'), userId: 'Ab3dE9fG' }], nextCursor: null })
    await open()
    await wrapper!.find('.log-row').trigger('click')
    expect(wrapper!.find('.detail dl').text()).toContain(`${t('admin.logs.user')}Ab3dE9fG`)
  })

  it('shows where each request came from, and filters by it', async () => {
    page = async () => ({
      items: [{ ...log('req_1'), source: 'budget' }, log('req_old')],
      nextCursor: null,
    })
    await open()
    // entries from before the server recorded it have none
    expect(wrapper!.findAll('.log-row .source').map((cell) => cell.text())).toEqual(['budget', '—'])

    wrapper!.findComponent({ name: 'ElSelect' }).vm.$emit('update:modelValue', 'shortcut')
    await flushPromises()
    expect(lastParams()).toEqual({ status: 'errors', source: 'shortcut' })
  })

  it('searches once the typing stops', async () => {
    await open()
    await wrapper!.find('input').setValue('boo')
    await wrapper!.find('input').setValue('boom')
    expect(searches()).toHaveLength(1)

    vi.advanceTimersByTime(300)
    await flushPromises()
    expect(searches()).toHaveLength(2)
    expect(lastParams()).toEqual({ status: 'errors', q: 'boom' })
  })

  it('finds the request named in the address, whatever its status, and opens it', async () => {
    await open('/logs?requestId=req_abc')
    expect(lastParams()).toEqual({ status: 'all', q: 'req_abc' })
    expect(wrapper!.find('.detail code').text()).toBe('req_abc')
  })

  it('pages with the cursor', async () => {
    page = async () => ({ items: [log('req_1')], nextCursor: '2026-12-26:4' })
    await open()
    page = async () => ({ items: [log('req_2')], nextCursor: null })
    await wrapper!.find('.more').trigger('click')
    await flushPromises()
    expect(lastParams()).toEqual({ status: 'errors', cursor: '2026-12-26:4' })
    expect(wrapper!.findAll('.log')).toHaveLength(2)
    expect(wrapper!.find('.more').exists()).toBe(false)
  })

  it('says when nothing matches, and offers a retry when loading fails', async () => {
    page = async () => ({ items: [], nextCursor: null })
    await open()
    expect(wrapper!.text()).toContain(t('admin.logs.empty'))

    page = async () => {
      throw { response: { status: 429 } }
    }
    await wrapper!.find('.chip:nth-child(4)').trigger('click')
    await flushPromises()
    expect(wrapper!.text()).toContain(t('admin.logs.tooMany'))
    expect(wrapper!.text()).not.toContain(t('admin.logs.empty'))
  })
})
