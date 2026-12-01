import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { reactive } from 'vue'
import { createI18n } from 'vue-i18n'
import ElementPlus from 'element-plus'
import en from '@/locales/en'
import zh from '@/locales/zh'
import type { RecentRequestLog, RequestLogDaySummary, RequestLogListPage } from '@/utilities/RequestLogQuery'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
vi.mock('@/interceptors/HttpClient', () => ({ default: http }))

const router = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }))
const routeState = vi.hoisted(() => ({ current: null as null | { path: string; query: Record<string, unknown>; params: object } }))
vi.mock('vue-router', () => ({
  useRouter: () => router,
  useRoute: () => routeState.current,
}))

import LogSearcherView from '../LogSearcherView.vue'

const SUMMARY_PATH = '/auth/admin/request-logs/summary'
const LIST_PREFIX = '/auth/admin/request-logs?'
const SEARCH_PREFIX = '/auth/admin/request-logs/req_'

const DAYS: RequestLogDaySummary[] = [
  { date: '2026-12-01', total: 40, clientErrors: 3, serverErrors: 2 },
  { date: '2026-11-30', total: 10, clientErrors: 0, serverErrors: 0 },
]

const row = (over: Partial<RecentRequestLog> = {}): RecentRequestLog => ({
  requestId: 'req_0123456789ab',
  timestamp: '2026-12-01 10:49:41.185',
  method: 'GET',
  path: '/api/budget',
  statusCode: 500,
  ...over,
})

const page = (items: RecentRequestLog[], nextCursor: string | null = null, retentionDays = 7): { data: { data: RequestLogListPage } } => ({
  data: { data: { items, nextCursor, retentionDays } },
})

/** Parsed query of every list request made so far. */
const listQueries = () =>
  http.get.mock.calls
    .map((c) => c[0] as string)
    .filter((u) => u.startsWith(LIST_PREFIX))
    .map((u) => Object.fromEntries(new URLSearchParams(u.slice(LIST_PREFIX.length))))

type ListHandler = (query: Record<string, string>) => unknown

async function mountView(opts: { list?: ListHandler; summary?: unknown; search?: unknown; query?: Record<string, unknown> } = {}) {
  routeState.current = reactive({ path: '/admin/log-searcher', query: opts.query ?? {}, params: {} })
  http.get.mockImplementation(async (url: string) => {
    if (url === SUMMARY_PATH) {
      if (opts.summary instanceof Error) throw opts.summary
      return { data: { data: opts.summary ?? DAYS } }
    }
    if (url.startsWith(LIST_PREFIX)) {
      const q = Object.fromEntries(new URLSearchParams(url.slice(LIST_PREFIX.length)))
      const reply = opts.list ? await opts.list(q) : page([])
      if (reply instanceof Error) throw reply
      return reply
    }
    if (url.startsWith(SEARCH_PREFIX)) return { data: { data: opts.search ?? [] } }
    throw new Error(`unexpected GET ${url}`)
  })
  const i18n = createI18n({ legacy: false, locale: 'en', fallbackLocale: 'en', messages: { en, zh } })
  const wrapper = mount(LogSearcherView, {
    global: { plugins: [i18n, ElementPlus], stubs: { PageBackButton: true } },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

const browseRows = (w: VueWrapper) => w.findAll('.ls-latest .ls-row')
const dayChips = (w: VueWrapper) => w.findAll('.ls-days .ls-chip')

describe('LogSearcherView — browse panel', () => {
  let wrapper: VueWrapper | undefined

  beforeEach(() => {
    http.get.mockReset()
    router.replace.mockReset()
    // Behave like vue-router: replacing the query updates the current route
    router.replace.mockImplementation(async ({ query }: { query: Record<string, unknown> }) => {
      routeState.current!.query = Object.fromEntries(Object.entries(query).filter(([, v]) => v !== undefined))
    })
    router.push.mockReset()
    localStorage.clear()
  })
  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    vi.useRealTimers()
    document.body.innerHTML = ''
  })

  it('on mount loads the day summary and the first page of errors (status=errors, limit=50, no cursor)', async () => {
    wrapper = await mountView({ list: () => page([row()]) })
    const urls = http.get.mock.calls.map((c) => c[0])
    expect(urls).toContain(SUMMARY_PATH)
    expect(listQueries()).toEqual([{ status: 'errors', limit: '50' }])
  })

  it('shows the title/hint with the server retention, the rows, and formatted timestamps', async () => {
    wrapper = await mountView({ list: () => page([row(), row({ requestId: 'req_bbbbbbbbbbbb', statusCode: 404, method: 'POST', path: '/api/x' })], null, 5) })
    expect(wrapper.get('.ls-latest h2').text()).toBe('Last 5 days')
    expect(wrapper.get('.ls-latest-hint').text()).toContain('kept for 5 days')
    const rows = browseRows(wrapper)
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('500')
    expect(rows[0].text()).toContain('/api/budget')
    expect(rows[0].text()).toContain('1 Dec 2026, 10:49:41')
    expect(rows[1].get('.ls-pill').classes()).toContain('ls-pill--warning')
  })

  it('day chips: "All days" + one chip per day, labelled "1 Dec" with the error count for the status filter', async () => {
    wrapper = await mountView()
    const chips = dayChips(wrapper)
    expect(chips.map((c) => c.text().replace(/\s+/g, ' '))).toEqual(['All days', '1 Dec 5', '30 Nov 0'])
    expect(chips[0].classes()).toContain('ls-chip--active')
    expect(chips[1].get('.ls-chip-count').classes()).toContain('ls-chip-count--alert')
    expect(chips[2].get('.ls-chip-count').classes()).not.toContain('ls-chip-count--alert')
  })

  it('no day chips when the summary request fails; the list still loads', async () => {
    wrapper = await mountView({ summary: new Error('403'), list: () => page([row()]) })
    expect(wrapper.find('.ls-days').exists()).toBe(false)
    expect(browseRows(wrapper)).toHaveLength(1)
  })

  it('clicking a day chip reloads the list for that date and marks it active; "All days" clears it', async () => {
    wrapper = await mountView()
    await dayChips(wrapper)[1].trigger('click')
    await flushPromises()
    expect(listQueries().at(-1)).toEqual({ status: 'errors', limit: '50', date: '2026-12-01' })
    expect(dayChips(wrapper)[1].classes()).toContain('ls-chip--active')
    expect(dayChips(wrapper)[0].classes()).not.toContain('ls-chip--active')

    await dayChips(wrapper)[0].trigger('click')
    await flushPromises()
    expect(listQueries().at(-1)).toEqual({ status: 'errors', limit: '50' })
  })

  it('changing the status filter reloads the list and updates the chip counts', async () => {
    wrapper = await mountView()
    wrapper.findComponent({ name: 'ElSegmented' }).vm.$emit('update:modelValue', '4xx')
    await flushPromises()
    expect(listQueries().at(-1)).toEqual({ status: '4xx', limit: '50' })
    expect(dayChips(wrapper)[1].text()).toContain('3')

    wrapper.findComponent({ name: 'ElSegmented' }).vm.$emit('update:modelValue', 'all')
    await flushPromises()
    expect(listQueries().at(-1)).toEqual({ status: 'all', limit: '50' })
    // "all" shows totals and never uses the alert style
    expect(dayChips(wrapper)[1].text()).toContain('40')
    expect(dayChips(wrapper)[1].get('.ls-chip-count').classes()).not.toContain('ls-chip-count--alert')
  })

  it('method filter: picking a method sends it; "Any method" ("") removes it', async () => {
    wrapper = await mountView()
    const select = wrapper.findComponent({ name: 'ElSelect' })
    select.vm.$emit('update:modelValue', 'POST')
    await flushPromises()
    expect(listQueries().at(-1)).toEqual({ status: 'errors', limit: '50', method: 'POST' })
    select.vm.$emit('update:modelValue', '')
    await flushPromises()
    expect(listQueries().at(-1)).toEqual({ status: 'errors', limit: '50' })
  })

  it('path filter is debounced (300 ms) and trimmed', async () => {
    vi.useFakeTimers()
    wrapper = await mountView()
    const before = listQueries().length
    await wrapper.get('.ls-filter-path input').setValue('  /bud')
    await wrapper.get('.ls-filter-path input').setValue('  /budget  ')
    await vi.advanceTimersByTimeAsync(299)
    expect(listQueries()).toHaveLength(before)
    await vi.advanceTimersByTimeAsync(1)
    await flushPromises()
    expect(listQueries()).toHaveLength(before + 1)
    expect(listQueries().at(-1)).toEqual({ status: 'errors', limit: '50', path: '/budget' })
  })

  it('"Load more" requests the next page with the cursor and appends; hidden when there is no next cursor', async () => {
    wrapper = await mountView({
      list: (q) => (q.before === 'c1' ? page([row({ requestId: 'req_cccccccccccc', path: '/api/older' })], null) : page([row()], 'c1')),
    })
    expect(browseRows(wrapper)).toHaveLength(1)
    const more = wrapper.get('.ls-more')
    expect(more.text()).toBe('Load more')
    await more.trigger('click')
    await flushPromises()
    expect(listQueries().at(-1)).toEqual({ status: 'errors', limit: '50', before: 'c1' })
    const rows = browseRows(wrapper)
    expect(rows).toHaveLength(2)
    expect(rows[1].text()).toContain('/api/older')
    expect(wrapper.find('.ls-more').exists()).toBe(false)
  })

  it('a filter change replaces (not appends) the rows and drops the cursor', async () => {
    wrapper = await mountView({
      list: (q) => (q.status === '5xx' ? page([row({ requestId: 'req_dddddddddddd', path: '/api/five' })]) : page([row(), row({ requestId: 'req_eeeeeeeeeeee' })], 'c1')),
    })
    expect(browseRows(wrapper)).toHaveLength(2)
    wrapper.findComponent({ name: 'ElSegmented' }).vm.$emit('update:modelValue', '5xx')
    await flushPromises()
    expect(listQueries().at(-1)).not.toHaveProperty('before')
    expect(browseRows(wrapper).map((r) => r.text())).toEqual([expect.stringContaining('/api/five')])
    expect(wrapper.find('.ls-more').exists()).toBe(false)
  })

  it('a slower, older list response never overwrites a newer filter result', async () => {
    let releaseOld!: () => void
    wrapper = await mountView({
      list: (q) => {
        if (q.status === 'errors' && !listQueries().some((x) => x.status === '5xx'))
          return page([row({ path: '/api/initial' })])
        if (q.status === '4xx') return new Promise((r) => (releaseOld = () => r(page([row({ path: '/api/stale' })]))))
        return page([row({ path: '/api/fresh' })])
      },
    })
    const seg = wrapper.findComponent({ name: 'ElSegmented' })
    seg.vm.$emit('update:modelValue', '4xx')
    await flushPromises()
    seg.vm.$emit('update:modelValue', '5xx')
    await flushPromises()
    releaseOld()
    await flushPromises()
    expect(browseRows(wrapper).map((r) => r.text())).toEqual([expect.stringContaining('/api/fresh')])
  })

  it('shows "Nothing matches" for an empty page and "Couldn\'t load" when the list request fails', async () => {
    wrapper = await mountView({ list: () => page([]) })
    expect(wrapper.get('.ls-latest').text()).toContain('Nothing matches these filters.')
    wrapper.unmount()

    wrapper = await mountView({ list: () => new Error('500') })
    expect(wrapper.get('.ls-latest').text()).toContain("Couldn't load the request list.")
    expect(browseRows(wrapper)).toHaveLength(0)
  })

  it('"All" hides the log searcher\'s own polling requests (with or without /api prefix)', async () => {
    wrapper = await mountView({
      list: (q) =>
        q.status === 'all'
          ? page([
              row({ requestId: 'req_111111111111', path: '/api/auth/admin/request-logs?status=all', statusCode: 200 }),
              row({ requestId: 'req_222222222222', path: '/auth/admin/recent-request-logs?limit=3', statusCode: 200 }),
              row({ requestId: 'req_333333333333', path: '/api/budget', statusCode: 200 }),
            ])
          : page([]),
    })
    wrapper.findComponent({ name: 'ElSegmented' }).vm.$emit('update:modelValue', 'all')
    await flushPromises()
    const rows = browseRows(wrapper)
    expect(rows).toHaveLength(1)
    expect(rows[0].text()).toContain('/api/budget')
  })

  it('"All": when a whole page is noise but more pages exist, "Load more" is still offered', async () => {
    const noise = Array.from({ length: 3 }, (_, i) =>
      row({ requestId: `req_00000000000${i}`, path: '/api/auth/admin/request-logs?status=all', statusCode: 200 }),
    )
    wrapper = await mountView({ list: (q) => (q.status === 'all' ? page(noise, 'c1') : page([])) })
    wrapper.findComponent({ name: 'ElSegmented' }).vm.$emit('update:modelValue', 'all')
    await flushPromises()
    // The user must be able to reach the older, non-noise requests on the next page.
    expect(wrapper.find('.ls-more').exists()).toBe(true)
  })

  it('clicking a row searches its request id, hides the browse panel and shows "Browse logs"; going back restores it', async () => {
    wrapper = await mountView({
      list: () => page([row({ requestId: 'req_aaaaaaaaaaaa' })]),
      search: [{ raw: 'raw line', timestamp: '2026-12-01 10:49:41.185', method: 'GET', path: '/api/budget', statusCode: 500, requestId: 'req_aaaaaaaaaaaa', entry: null }],
    })
    await browseRows(wrapper)[0].trigger('click')
    await flushPromises()
    expect(http.get).toHaveBeenCalledWith('/auth/admin/request-logs/req_aaaaaaaaaaaa')
    expect(router.replace).toHaveBeenCalledWith({ query: { requestId: 'req_aaaaaaaaaaaa' } })
    expect(wrapper.find('.ls-latest').exists()).toBe(false)

    const back = wrapper.get('button.ls-browse-link')
    expect(back.text()).toContain('Browse logs')

    expect(routeState.current!.query).toEqual({ requestId: 'req_aaaaaaaaaaaa' })
    await back.trigger('click')
    await flushPromises()
    expect(router.replace).toHaveBeenLastCalledWith({ query: { requestId: undefined } })
    expect(wrapper.find('button.ls-browse-link').exists()).toBe(false)
    expect(wrapper.find('.ls-latest').exists()).toBe(true)
    expect((wrapper.get('.ls-search-input input').element as HTMLInputElement).value).toBe('')
  })

  it('rows without a request id are disabled', async () => {
    wrapper = await mountView({ list: () => page([row({ requestId: null })]) })
    const r = browseRows(wrapper)[0]
    expect(r.attributes('disabled')).toBeDefined()
    await r.trigger('click')
    expect(http.get.mock.calls.some((c) => String(c[0]).startsWith(SEARCH_PREFIX))).toBe(false)
  })

  it('opening with ?requestId= shows the result (and "Browse logs"), not the browse panel', async () => {
    wrapper = await mountView({
      query: { requestId: 'req_aaaaaaaaaaaa' },
      search: [{ raw: 'raw line', timestamp: '2026-12-01 10:49:41.185', method: 'GET', path: '/api/budget', statusCode: 500, requestId: 'req_aaaaaaaaaaaa', entry: null }],
    })
    expect(http.get).toHaveBeenCalledWith('/auth/admin/request-logs/req_aaaaaaaaaaaa')
    expect(wrapper.find('.ls-latest').exists()).toBe(false)
    expect(wrapper.find('button.ls-browse-link').exists()).toBe(true)
  })
})

describe('admin.logSearcher locale keys', () => {
  const keys = (o: object, p = ''): string[] =>
    Object.entries(o).flatMap(([k, v]) => (typeof v === 'object' && v ? keys(v, `${p}${k}.`) : [`${p}${k}`]))

  it('en and zh define the same admin.logSearcher.* keys', () => {
    expect(keys(zh.admin.logSearcher).sort()).toEqual(keys(en.admin.logSearcher).sort())
  })

  it('badge / browse strings keep their placeholders in both locales', () => {
    for (const ls of [en.admin.logSearcher, zh.admin.logSearcher]) {
      expect(ls.errorsBadge).toContain('{n}')
      expect(ls.errorsBadge).toContain('{days}')
      expect(ls.noErrors).toContain('{days}')
      expect(ls.browseTitle).toContain('{n}')
      expect(ls.browseHint).toContain('{n}')
    }
  })
})
