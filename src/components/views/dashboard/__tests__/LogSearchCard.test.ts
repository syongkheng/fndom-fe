import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import ElementPlus from 'element-plus'
import en from '@/locales/en'
import zh from '@/locales/zh'
import { ApiRoute } from '@/constants/ApiRoute'
import type { RecentRequestLog, RequestLogDaySummary } from '@/utilities/RequestLogQuery'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
vi.mock('@/interceptors/HttpClient', () => ({ default: http }))

const push = vi.hoisted(() => vi.fn())
vi.mock('vue-router', () => ({
  useRouter: () => ({ push, replace: push, back: vi.fn(), resolve: (r: unknown) => ({ href: String(r) }) }),
  useRoute: () => ({ path: '/dashboard', query: {}, params: {} }),
}))

import LogSearchCard from '../LogSearchCard.vue'

const RECENT_URL = ApiRoute.ADMIN.RECENT_REQUEST_LOGS(3)
const SUMMARY_URL = ApiRoute.ADMIN.REQUEST_LOG_SUMMARY

const day = (date: string, clientErrors: number, serverErrors: number, total = 100): RequestLogDaySummary => ({
  date,
  total,
  clientErrors,
  serverErrors,
})

const log = (over: Partial<RecentRequestLog> = {}): RecentRequestLog => ({
  requestId: 'req_0123456789ab',
  timestamp: '2026-12-01 10:00:00.000',
  method: 'GET',
  path: '/budget',
  statusCode: 200,
  ...over,
})

type Reply = { data: unknown } | Error

async function mountCard(replies: { recent?: Reply; summary?: Reply }, locale: 'en' | 'zh' = 'en') {
  http.get.mockImplementation(async (url: string) => {
    const reply = url === RECENT_URL ? replies.recent : url === SUMMARY_URL ? replies.summary : undefined
    if (!reply) throw new Error(`unexpected GET ${url}`)
    if (reply instanceof Error) throw reply
    return { data: reply }
  })
  const i18n = createI18n({ legacy: false, locale, fallbackLocale: 'en', messages: { en, zh } })
  const wrapper = mount(LogSearchCard, { global: { plugins: [i18n, ElementPlus] } })
  await flushPromises()
  return wrapper
}

describe('LogSearchCard', () => {
  let wrapper: VueWrapper | undefined

  beforeEach(() => {
    http.get.mockReset()
    push.mockReset()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
  })

  it('fetches the 3 latest requests and the 7-day summary on mount', async () => {
    wrapper = await mountCard({ recent: { data: [] }, summary: { data: [] } })
    const urls = http.get.mock.calls.map((c) => c[0]).sort()
    expect(urls).toEqual([RECENT_URL, SUMMARY_URL].sort())
  })

  describe('errors badge', () => {
    it('shows "N errors in D days" (4xx + 5xx across all kept days) with the alert style', async () => {
      const days = [day('2026-12-01', 3, 2), day('2026-11-30', 0, 1), ...Array.from({ length: 5 }, (_, i) => day(`2026-11-2${i}`, 1, 0))]
      wrapper = await mountCard({ recent: { data: [] }, summary: { data: days } })
      const badge = wrapper.get('button.lsc-errors')
      expect(badge.text()).toBe('11 errors in 7 days')
      expect(badge.classes()).toContain('lsc-errors--alert')
    })

    it('uses the number of days the server returned for the "days" count', async () => {
      wrapper = await mountCard({ recent: { data: [] }, summary: { data: [day('2026-12-01', 1, 0), day('2026-11-30', 0, 0), day('2026-11-29', 0, 0)] } })
      expect(wrapper.get('button.lsc-errors').text()).toBe('1 errors in 3 days')
    })

    it('shows "No errors in D days" without the alert style when the count is 0', async () => {
      wrapper = await mountCard({ recent: { data: [] }, summary: { data: [day('2026-12-01', 0, 0), day('2026-11-30', 0, 0)] } })
      const badge = wrapper.get('button.lsc-errors')
      expect(badge.text()).toBe('No errors in 2 days')
      expect(badge.classes()).not.toContain('lsc-errors--alert')
    })

    it('falls back to 7 days when the summary is an empty list', async () => {
      wrapper = await mountCard({ recent: { data: [] }, summary: { data: [] } })
      expect(wrapper.get('button.lsc-errors').text()).toBe('No errors in 7 days')
    })

    it('renders the zh wording', async () => {
      wrapper = await mountCard({ recent: { data: [] }, summary: { data: [day('2026-12-01', 2, 3)] } }, 'zh')
      expect(wrapper.get('button.lsc-errors').text()).toBe('1 天内 5 个错误')
    })

    it('is hidden when the summary request fails, and the recent list still renders', async () => {
      wrapper = await mountCard({ recent: { data: [log()] }, summary: new Error('403') })
      expect(wrapper.find('button.lsc-errors').exists()).toBe(false)
      expect(wrapper.findAll('.lsc-recent-row')).toHaveLength(1)
    })

    it('navigates to the log searcher browse page (no query) when clicked', async () => {
      wrapper = await mountCard({ recent: { data: [] }, summary: { data: [day('2026-12-01', 1, 0)] } })
      await wrapper.get('button.lsc-errors').trigger('click')
      expect(push).toHaveBeenCalledWith('/admin/log-searcher')
    })
  })

  describe('recent rows', () => {
    it('render method + path, and a row with a requestId opens that request in the log searcher', async () => {
      wrapper = await mountCard({
        recent: { data: [log({ requestId: 'req_aaaaaaaaaaaa', method: 'POST', path: '/x', statusCode: 500 }), log()] },
        summary: { data: [] },
      })
      const rows = wrapper.findAll('.lsc-recent-row')
      expect(rows).toHaveLength(2)
      expect(rows[0].text()).toContain('POST')
      expect(rows[0].text()).toContain('/x')
      expect(rows[0].classes()).toContain('lsc-recent-row--link')

      await rows[0].trigger('click')
      expect(push).toHaveBeenCalledWith('/admin/log-searcher?requestId=req_aaaaaaaaaaaa')
    })

    it('a row without a requestId is not a link and does nothing when clicked', async () => {
      wrapper = await mountCard({ recent: { data: [log({ requestId: null })] }, summary: { data: [] } })
      const row = wrapper.get('.lsc-recent-row')
      expect(row.classes()).not.toContain('lsc-recent-row--link')
      await row.trigger('click')
      expect(push).not.toHaveBeenCalled()
    })

    it('a failed recent-logs fetch leaves no list but the badge still shows', async () => {
      wrapper = await mountCard({ recent: new Error('500'), summary: { data: [day('2026-12-01', 0, 4)] } })
      expect(wrapper.find('.lsc-recent-list').exists()).toBe(false)
      expect(wrapper.get('button.lsc-errors').text()).toBe('4 errors in 1 days')
    })
  })

  it('search box still navigates by requestId', async () => {
    wrapper = await mountCard({ recent: { data: [] }, summary: { data: [] } })
    await wrapper.get('input').setValue('  req_0123456789ab ')
    await wrapper.get('.log-search-bar button').trigger('click')
    expect(push).toHaveBeenCalledWith('/admin/log-searcher?requestId=req_0123456789ab')
  })
})
