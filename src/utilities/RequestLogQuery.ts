// Request-log browsing (qindom GET /auth/admin/request-logs and /summary). qindom keeps request
// logs for 7 days and masks personal data at source, so nothing here redacts anything.

export type RequestLogStatusFilter = 'errors' | '5xx' | '4xx' | 'all'

export interface RequestLogFilters {
  status: RequestLogStatusFilter
  /** One kept day, "YYYY-MM-DD" (Singapore); null = all kept days */
  date: string | null
  /** "GET" / "POST" …; null = any */
  method: string | null
  /** Path substring (case-insensitive on the server) */
  path: string
}

export interface RecentRequestLog {
  requestId: string | null
  timestamp: string
  method: string
  path: string
  statusCode: number | null
}

export interface RequestLogListPage {
  items: RecentRequestLog[]
  nextCursor: string | null
  retentionDays: number
}

export interface RequestLogDaySummary {
  date: string
  total: number
  clientErrors: number
  serverErrors: number
}

export const DEFAULT_REQUEST_LOG_FILTERS: RequestLogFilters = { status: 'errors', date: null, method: null, path: '' }
export const REQUEST_LOG_PAGE_SIZE = 50
/** Must match qindom's path filter cap. */
export const REQUEST_LOG_PATH_MAX_LENGTH = 200

/** Query string for one page: only the filters that are set, plus the cursor of the previous page. */
export function requestLogListQuery(filters: RequestLogFilters, before?: string | null, limit = REQUEST_LOG_PAGE_SIZE): string {
  const params = new URLSearchParams({ status: filters.status, limit: String(limit) })
  if (filters.date) params.set('date', filters.date)
  if (filters.method) params.set('method', filters.method)
  const path = filters.path.trim().slice(0, REQUEST_LOG_PATH_MAX_LENGTH)
  if (path) params.set('path', path)
  if (before) params.set('before', before)
  return params.toString()
}

/** 4xx + 5xx across the given days. */
export const errorCount = (days: RequestLogDaySummary[]) =>
  days.reduce((sum, day) => sum + day.clientErrors + day.serverErrors, 0)

/** Errors counted for a status filter on one day (the number shown on its chip). */
export function dayCount(day: RequestLogDaySummary, status: RequestLogStatusFilter): number {
  if (status === '5xx') return day.serverErrors
  if (status === '4xx') return day.clientErrors
  if (status === 'errors') return day.clientErrors + day.serverErrors
  return day.total
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** "2026-12-01" → "1 Dec" (as-is, no timezone shift). */
export function formatLogDay(date: string): string {
  const m = date.match(/^\d{4}-(\d{2})-(\d{2})$/)
  return m ? `${Number(m[2])} ${MONTHS[Number(m[1]) - 1]}` : date
}
