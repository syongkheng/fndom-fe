import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import { routes } from '..'

async function go(to: string) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  await router.push(to)
  return router.currentRoute.value
}

describe('routes', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    // signed out
    http.post.mockReset().mockResolvedValue({ data: { data: { exist: false } } })
  })

  it('has the guestbook, profile and privacy only', () => {
    expect(routes.map((r) => r.path).sort()).toEqual(
      [
        '/',
        '/guestbook',
        '/g/:token',
        '/guestbook/wall',
        '/guestbook/:id(\\d+)',
        '/guestbook/:id(\\d+)/replay',
        '/guestbook/privacy',
        '/profile',
        '/privacy',
        '/404',
        '/:pathMatch(.*)*',
      ].sort(),
    )
  })

  it('leaves the home page public, so the guards cannot loop', async () => {
    const home = await go('/')
    expect(home.name).toBe('guestbook-list')
    expect(home.fullPath).toBe('/')
    expect(http.post).not.toHaveBeenCalled()
  })

  it.each(['/profile', '/guestbook/5', '/guestbook/5/replay'])(
    'sends a signed-out visitor of %s to the home page to sign in',
    async (path) => {
      const route = await go(path)
      expect(route.name).toBe('guestbook-list')
      expect(route.query).toEqual({ showLogin: 'true' })
    },
  )

  it.each(['/guestbook', '/house', '/house/view/abc', '/apple-pay', '/admin/users', '/nowhere'])(
    'sends %s to the home page',
    async (path) => {
      const route = await go(path)
      expect(route.path).toBe('/')
      expect(route.name).toBe('guestbook-list')
    },
  )

  it.each([
    ['/g/abc', 'guestbook-guest'],
    ['/guestbook/wall#key', 'guestbook-wall'],
    ['/guestbook/privacy', 'guestbook-privacy'],
  ])('opens %s without signing in', async (path, name) => {
    const route = await go(path)
    expect(route.name).toBe(name)
    expect(route.fullPath).toBe(path)
  })
})
