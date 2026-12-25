import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@/interceptors/HttpClient', () => ({ default: http }))

import { routesFor } from '..'

const paths = (wedding: boolean) => routesFor(wedding).map((r) => r.path)

async function go(wedding: boolean, to: string) {
  const router = createRouter({ history: createMemoryHistory(), routes: routesFor(wedding) })
  await router.push(to)
  return router.currentRoute.value
}

const GUEST_PAGES = ['/g/:token', '/guestbook/wall', '/guestbook/:id(\\d+)', '/guestbook/privacy']

describe('routes', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    // signed out
    http.post.mockReset().mockResolvedValue({ data: { data: { exist: false } } })
  })

  it('gives the wedding site the guestbook, profile and privacy only', () => {
    expect(paths(true).sort()).toEqual(
      [
        '/',
        '/guestbook',
        ...GUEST_PAGES,
        '/profile',
        '/privacy',
        '/404',
        '/:pathMatch(.*)*',
      ].sort(),
    )
  })

  it('keeps every page, the guestbook included, on the main site', () => {
    expect(paths(false)).toEqual(
      expect.arrayContaining(['/', '/house', '/apple-pay', '/admin', '/guestbook', ...GUEST_PAGES]),
    )
    expect(paths(false)).not.toContain('/:pathMatch(.*)*')
  })

  it('leaves the wedding home public, so the guards cannot loop', async () => {
    const home = await go(true, '/')
    expect(home.name).toBe('guestbook-list')
    expect(home.fullPath).toBe('/')
    expect(http.post).not.toHaveBeenCalled()
  })

  it.each(['/profile', '/guestbook/5'])(
    'sends a signed-out visitor of %s to the wedding home to sign in',
    async (path) => {
      const route = await go(true, path)
      expect(route.name).toBe('guestbook-list')
      expect(route.query).toEqual({ showLogin: 'true' })
    },
  )

  it.each(['/guestbook', '/house', '/house/view/abc', '/apple-pay', '/admin/users', '/nowhere'])(
    'sends %s to the wedding home',
    async (path) => {
      const route = await go(true, path)
      expect(route.path).toBe('/')
      expect(route.name).toBe('guestbook-list')
    },
  )

  it.each([
    ['/g/abc', 'guestbook-guest'],
    ['/guestbook/wall#key', 'guestbook-wall'],
    ['/guestbook/privacy', 'guestbook-privacy'],
  ])('opens %s on the wedding site without signing in', async (path, name) => {
    const route = await go(true, path)
    expect(route.name).toBe(name)
    expect(route.fullPath).toBe(path)
  })
})
