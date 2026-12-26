import { describe, expect, it } from 'vitest'
import type { RouteLocationNormalized } from 'vue-router'
import { scrollBehavior } from '../scrollBehavior'

const at = (path: string) => ({ path }) as RouteLocationNormalized
const scroll = (to: string, from: string, saved: { left: number; top: number } | null = null) =>
  scrollBehavior(at(to), at(from) as never, saved)

describe('scrollBehavior', () => {
  it('opens another page at the top', () => {
    expect(scroll('/privacy', '/')).toEqual({ top: 0 })
  })

  it('returns to where you were on Back', () => {
    expect(scroll('/', '/privacy', { left: 0, top: 900 })).toEqual({ left: 0, top: 900 })
  })

  it('stays put when only the query or hash changes', () => {
    expect(scroll('/logs', '/logs')).toBe(false)
  })
})
