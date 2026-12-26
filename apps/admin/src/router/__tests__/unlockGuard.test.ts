import { describe, it, expect, vi, beforeEach } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter, type Router } from 'vue-router'
import { ApiRoute } from '@shared/constants/ApiRoute'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import { routes } from '..'
import { useStepUpStore } from '@/stores/stepUp'

let router: Router

beforeEach(() => {
  setActivePinia(createPinia())
  http.get.mockReset()
  http.post.mockReset()
  http.post.mockImplementation(async (url: string) => ({
    data: {
      data:
        url === ApiRoute.ADMIN.STEP_UP_VERIFY
          ? { token: 't', expiresAt: Date.now() + 60_000 }
          : { exist: true, roles: ['SYSTEM_R5'], username: 'boss' },
    },
  }))
  router = createRouter({ history: createMemoryHistory(), routes })
})

describe('the unlock guard', () => {
  it('sends the owner to unlock before the page, with only the sign-in check made', async () => {
    await router.push('/logs?requestId=req_1')
    expect(router.currentRoute.value.name).toBe('unlock')
    expect(router.currentRoute.value.query.redirect).toBe('/logs?requestId=req_1')
    expect(http.get).not.toHaveBeenCalled()
    const asked = new Set(http.post.mock.calls.map((call) => call[0]))
    expect([...asked]).toEqual([ApiRoute.AUTHENTICATE.TOKEN_VERIFICATION])
  })

  it('lets an unlocked owner through, and past the unlock page without leaving the app', async () => {
    await router.push('/unlock')
    await useStepUpStore().verifyCode('123456')
    await router.push('/users')
    expect(router.currentRoute.value.path).toBe('/users')
    await router.push('/unlock?redirect=https://evil.example')
    expect(router.currentRoute.value.path).toBe('/')
  })
})
