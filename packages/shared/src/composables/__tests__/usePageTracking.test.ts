import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { Analytics } from '@shared/analytics/events'
import { usePageTracking } from '../usePageTracking'

const Page = defineComponent({ render: () => h('div') })

/** An app that has just been opened at `start`. */
async function visit(start = '/') {
  const history = createMemoryHistory()
  history.replace(start)
  const router = createRouter({
    history,
    routes: [
      { path: '/', name: 'home', component: Page },
      { path: '/privacy', name: 'privacy', component: Page },
      { path: '/wall', name: 'wall', component: Page, meta: { bare: true } },
    ],
  })
  mount(
    defineComponent({
      setup() {
        usePageTracking()
        return () => null
      },
    }),
    { global: { plugins: [router] } },
  )
  await router.isReady()
  const seen = () => vi.mocked(Analytics.pageView).mock.calls.map(([path]) => path)
  return { router, seen }
}

describe('usePageTracking', () => {
  beforeEach(() => {
    vi.spyOn(Analytics, 'pageView').mockImplementation(() => {})
    vi.mocked(Analytics.pageView).mockClear()
  })

  it('counts each page, the first one too when it is opened at a #part', async () => {
    const { router, seen } = await visit('/#try')
    await router.push('/privacy')
    await router.push('/')

    expect(seen()).toEqual(['/', '/privacy', '/'])
  })

  it('does not count another #part of the page already on screen', async () => {
    const { router, seen } = await visit()
    await router.push('/#try')
    await router.push('/')
    await router.push('/#other')

    expect(seen()).toEqual(['/'])
  })

  it('never counts a guestbook page', async () => {
    const { seen } = await visit('/wall')

    expect(seen()).toEqual([])
  })
})
