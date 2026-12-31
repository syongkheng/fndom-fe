// Mirrors qindom src/utils/logging/RequestLog.types.ts.

export interface RequestLog {
  t: number
  id: string
  method: string
  path: string
  status: number
  errorCode: string | null
  ms: number
  ip: string
  /** The site or caller: main, budget, …, shortcut, direct. Older entries have none. */
  source?: string
  /** The signed-in user’s external id (`AdminUser.id`). */
  userId?: string
  error?: string
}

export interface RequestLogPage {
  items: RequestLog[]
  nextCursor: string | null
}

export interface RequestLogDay {
  date: string
  total: number
  clientErrors: number
  serverErrors: number
}
