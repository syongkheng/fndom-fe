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

const session = (exist: boolean) => ({ data: { data: { exist, roles: [], username: 'demo' } } })

describe('routes', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    // signed out
    http.post.mockReset().mockResolvedValue(session(false))
  })

  it('has the planner, about, Rail Green, the shared view, profile and privacy only', () => {
    expect(routes.map((r) => r.path).sort()).toEqual(
      [
        '/',
        '/about',
        '/rail-green',
        '/house/view/:token',
        '/profile',
        '/privacy',
        '/404',
        '/:pathMatch(.*)*',
      ].sort(),
    )
  })

  it('opens /rail-green without signing in, as a normal page with the footer', async () => {
    const route = await go('/rail-green')
    expect(route.name).toBe('rail-green')
    expect(route.meta).toEqual({})
    expect(http.post).not.toHaveBeenCalled()
  })

  it.each([
    ['/', 'house'],
    ['/about', 'about'],
    // share links made while the planner was on awense.com keep this path
    ['/house/view/tok123', 'house-view'],
  ])('opens %s without signing in, filling the screen', async (path, name) => {
    const route = await go(path)
    expect(route.name).toBe(name)
    expect(route.fullPath).toBe(path)
    expect(route.meta).toEqual({ fullbleed: true, hideFooter: true })
    expect(http.post).not.toHaveBeenCalled()
  })

  it('sends a signed-out visitor of /profile to the planner to sign in', async () => {
    const route = await go('/profile')
    expect(route.name).toBe('house')
    expect(route.query).toEqual({ showLogin: 'true' })
  })

  it('opens /profile once signed in', async () => {
    http.post.mockResolvedValue(session(true))
    expect((await go('/profile')).path).toBe('/profile')
  })

  it.each(['/house', '/house/view', '/dashboard', '/camera', '/guestbook', '/apple-pay', '/nowhere'])(
    'sends %s to the planner',
    async (path) => {
      const route = await go(path)
      expect(route.path).toBe('/')
      expect(route.name).toBe('house')
    },
  )

  it.each(['/privacy', '/404'])('opens %s without signing in', async (path) => {
    expect((await go(path)).path).toBe(path)
    expect(http.post).not.toHaveBeenCalled()
  })
})
