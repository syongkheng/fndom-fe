import { describe, it, expect } from 'vitest'
import { routes } from '..'

const paths = routes.map((r) => r.path)

describe('routes', () => {
  it('has the pages of awense.com', () => {
    expect(paths).toEqual(
      expect.arrayContaining([
        '/',
        '/house',
        '/house/view/:token',
        '/apple-pay',
        '/ss-key',
        '/camera',
        '/analytics',
        '/admin',
        '/profile',
        '/privacy',
        '/404',
      ]),
    )
  })

  it('leaves the guestbook to the wedding site', () => {
    expect(paths.filter((p) => /^\/(g\/|guestbook)/.test(p))).toEqual([])
    expect(paths).not.toContain('/:pathMatch(.*)*')
  })
})
