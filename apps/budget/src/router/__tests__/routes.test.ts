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

  it('has spending, the API key, profile and privacy only', () => {
    expect(routes.map((r) => r.path).sort()).toEqual(
      ['/', '/ss-key', '/profile', '/privacy', '/404', '/:pathMatch(.*)*'].sort(),
    )
  })

  it('leaves the home page public, so the guards cannot loop', async () => {
    const home = await go('/')
    expect(home.name).toBe('budget')
    expect(home.fullPath).toBe('/')
    expect(http.post).not.toHaveBeenCalled()
  })

  it.each(['/ss-key', '/profile'])(
    'sends a signed-out visitor of %s to the home page to sign in',
    async (path) => {
      const route = await go(path)
      expect(route.name).toBe('budget')
      expect(route.query).toEqual({ showLogin: 'true' })
    },
  )

  it.each(['/ss-key', '/profile'])('opens %s once signed in', async (path) => {
    http.post.mockResolvedValue(session(true))
    expect((await go(path)).path).toBe(path)
  })

  it.each(['/apple-pay', '/dashboard', '/house', '/guestbook', '/admin/users', '/nowhere'])(
    'sends %s to the home page',
    async (path) => {
      const route = await go(path)
      expect(route.path).toBe('/')
      expect(route.name).toBe('budget')
    },
  )

  it.each(['/privacy', '/404'])('opens %s without signing in', async (path) => {
    expect((await go(path)).path).toBe(path)
    expect(http.post).not.toHaveBeenCalled()
  })
})
