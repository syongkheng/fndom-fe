import { describe, it, expect } from 'vitest'
import { routes } from '..'

const paths = routes.map((r) => r.path)

describe('routes', () => {
  it('has the pages of awense.com', () => {
    expect(paths).toEqual(expect.arrayContaining(['/', '/camera', '/profile', '/privacy', '/404']))
  })

  it('leaves the owner’s tools to the admin site', () => {
    expect(paths.filter((p) => /^\/(admin|analytics)/.test(p))).toEqual([])
  })

  it('leaves the house planner to the house site', () => {
    expect(paths.filter((p) => p.startsWith('/house'))).toEqual([])
  })

  it('leaves expense tracking to the budget site', () => {
    expect(paths).not.toContain('/apple-pay')
    expect(paths).not.toContain('/ss-key')
  })

  it('leaves the guestbook to the wedding site', () => {
    expect(paths.filter((p) => /^\/(g\/|guestbook)/.test(p))).toEqual([])
    expect(paths).not.toContain('/:pathMatch(.*)*')
  })
})
