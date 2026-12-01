import { describe, it, expect } from 'vitest'
import {
  DEFAULT_REQUEST_LOG_FILTERS,
  REQUEST_LOG_PATH_MAX_LENGTH,
  dayCount,
  errorCount,
  formatLogDay,
  requestLogListQuery,
} from '@/utilities/RequestLogQuery'
import { ApiRoute } from '@/constants/ApiRoute'

const day = { date: '2026-12-01', total: 40, clientErrors: 3, serverErrors: 2 }

describe('requestLogListQuery', () => {
  it('defaults to errors, a page of 50, and no other filters', () => {
    expect(requestLogListQuery(DEFAULT_REQUEST_LOG_FILTERS)).toBe('status=errors&limit=50')
  })

  it('adds only the filters that are set, trims the path, and passes the cursor', () => {
    const query = requestLogListQuery(
      { status: '5xx', date: '2026-11-30', method: 'POST', path: '  /budget  ' },
      '2026-11-30:12',
      20,
    )
    expect(Object.fromEntries(new URLSearchParams(query))).toEqual({
      status: '5xx',
      limit: '20',
      date: '2026-11-30',
      method: 'POST',
      path: '/budget',
      before: '2026-11-30:12',
    })
  })

  it('caps the path at the server limit and skips a blank one', () => {
    const long = requestLogListQuery({ ...DEFAULT_REQUEST_LOG_FILTERS, path: 'x'.repeat(500) })
    expect(new URLSearchParams(long).get('path')).toHaveLength(REQUEST_LOG_PATH_MAX_LENGTH)
    expect(requestLogListQuery({ ...DEFAULT_REQUEST_LOG_FILTERS, path: '   ' })).not.toContain('path=')
  })
})

describe('summary helpers', () => {
  it('dayCount follows the status filter; errorCount sums 4xx + 5xx', () => {
    expect(dayCount(day, 'errors')).toBe(5)
    expect(dayCount(day, '5xx')).toBe(2)
    expect(dayCount(day, '4xx')).toBe(3)
    expect(dayCount(day, 'all')).toBe(40)
    expect(errorCount([day, { ...day, clientErrors: 1, serverErrors: 0 }])).toBe(6)
    expect(errorCount([])).toBe(0)
  })

  it('formatLogDay keeps the server date as-is', () => {
    expect(formatLogDay('2026-12-01')).toBe('1 Dec')
    expect(formatLogDay('2026-01-31')).toBe('31 Jan')
    expect(formatLogDay('bad')).toBe('bad')
  })
})

describe('ApiRoute request-log routes', () => {
  it('list (with or without a query) and summary', () => {
    expect(ApiRoute.ADMIN.LIST_REQUEST_LOGS('status=errors')).toBe('/auth/admin/request-logs?status=errors')
    expect(ApiRoute.ADMIN.LIST_REQUEST_LOGS('')).toBe('/auth/admin/request-logs')
    expect(ApiRoute.ADMIN.REQUEST_LOG_SUMMARY).toBe('/auth/admin/request-logs/summary')
  })
})
