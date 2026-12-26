import { describe, it, expect } from 'vitest'
import { routes } from '..'

const paths = routes.map((r) => r.path)
const OWNER_PAGES = [
  '/logs',
  '/users',
  '/domains',
  '/analytics',
  '/analytics/:systemKey',
  '/analytics-access',
  '/tg-image',
  '/telegram-log-subscriptions',
]

describe('routes', () => {
  it('has the owner’s pages, each behind the owner guard', () => {
    for (const path of OWNER_PAGES) {
      const route = routes.find((r) => r.path === path)
      expect(route?.meta?.ownerOnly, path).toBe(true)
      expect(route?.beforeEnter, path).toBeTypeOf('function')
    }
  })

  it('leaves the front page public and sends unknown addresses to it', () => {
    expect(routes.find((r) => r.path === '/')?.beforeEnter).toBeUndefined()
    expect(routes.at(-1)).toMatchObject({ path: '/:pathMatch(.*)*', redirect: '/' })
    expect(paths).toEqual(expect.arrayContaining(['/profile', '/privacy', '/404']))
  })
})
