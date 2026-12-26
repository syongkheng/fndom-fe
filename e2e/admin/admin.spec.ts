import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'

const API = 'http://api.test.invalid'

const log = {
  t: Date.parse('2026-12-26T04:00:00Z'),
  id: 'req_0a1b2c3d4e5f',
  method: 'POST',
  path: '/applepay/card-label/12***',
  status: 500,
  errorCode: null,
  ms: 41,
  ip: '203.0.113.7',
  userId: 3,
  error:
    'Error: Connection lost\n    at Query.run (/home/ubuntu/qindom/src/applepay/ApplePay.service.js:41:11)',
}

const domains = {
  configured: true,
  missing: [],
  apex: 'awense.com',
  lockedNames: ['www', 'api', 'admin'],
  domains: [
    {
      name: 'api',
      hostname: 'api.awense.com',
      locked: true,
      vercel: 'missing',
      cloudflare: 'other',
    },
    {
      name: 'a-very-long-subdomain-for-a-couple-with-long-names',
      hostname: 'a-very-long-subdomain-for-a-couple-with-long-names.awense.com',
      locked: false,
      vercel: 'missing',
      cloudflare: 'ok',
    },
  ],
}

/** Just enough backend. Returns the paths asked for. `roles: null` is a signed-out visitor. */
async function stubApi(page: Page, roles: string[] | null) {
  const asked: string[] = []
  await page.route(`${API}/**`, (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    asked.push(pathname)
    const data: Record<string, unknown> = {
      '/auth/verification': { exist: roles !== null, roles: roles ?? [], username: 'demo' },
      '/domains': domains,
      '/auth/admin/request-logs': { items: [log], nextCursor: null },
      '/auth/admin/request-logs/summary': {
        days: [{ date: '2026-12-26', total: 9, clientErrors: 1, serverErrors: 1 }],
      },
    }
    return route.fulfill({ headers, json: { data: data[pathname] ?? [] } })
  })
  return asked
}

test('a signed-out visitor is asked to sign in, and is not indexed or counted', async ({
  page,
}) => {
  const asked = await stubApi(page, null)
  await page.goto('/')

  await expect(page).toHaveTitle('Awense Admin')
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow')
  await expect(page.locator('.signin-prompt')).toBeVisible()
  await expect(page.locator('.card, .primary-link, .tabbar')).toHaveCount(0)

  await page.goto('/logs')
  await expect(page.getByRole('dialog')).toBeVisible()
  expect(asked.filter((path) => path !== '/auth/verification')).toEqual([])
})

test('a signed-in visitor who is not the owner calls no admin address', async ({ page }) => {
  const asked = await stubApi(page, ['TRAVEL_R5'])
  for (const path of [
    '/',
    '/logs',
    '/users',
    '/domains',
    '/analytics',
    '/analytics/fndom',
    '/no/such/page',
  ]) {
    await page.goto(path)
    await expect(page).toHaveURL('/')
    await expect(page.locator('.no-access'), path).toBeVisible()
  }
  expect(asked.filter((path) => path !== '/auth/verification')).toEqual([])
})

test('the owner finds a request by its id and reads the error', async ({ page }) => {
  await stubApi(page, ['SYSTEM_R5'])
  await page.goto('/')
  await expect(page.locator('.card')).toHaveCount(7)

  await page.goto(`/logs?requestId=${log.id}`)
  await expect(page.locator('.detail code')).toHaveText(log.id)
  await expect(page.locator('.detail pre')).toContainText('Connection lost')
})

for (const width of [320, 390, 800, 1280]) {
  test(`the owner's pages fit a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await stubApi(page, ['SYSTEM_R5'])
    for (const [path, ready] of [
      ['/', '.card'],
      [`/logs?requestId=${log.id}`, '.detail'],
      ['/users', '.users-counts'],
      ['/domains', '.domain-list'],
    ]) {
      await page.goto(path!)
      await expect(page.locator(ready!).first()).toBeVisible()
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(sideways, path).toBeLessThanOrEqual(0)
      // the round back button stays round
      const back = page.locator('.page-back')
      if (width <= 600 && (await back.count())) {
        const box = (await back.boundingBox())!
        expect(box.width, path).toBe(box.height)
      }
    }
  })
}

test('the owner removes a subdomain only after typing its name', async ({ page }) => {
  await stubApi(page, ['SYSTEM_R5'])
  await page.goto('/domains')
  await expect(page.locator('.domain')).toHaveCount(2)
  await expect(page.locator('.domain').first().locator('.remove')).toHaveCount(0)

  await page.locator('.remove').click()
  const dialog = page.getByRole('dialog')
  const confirm = dialog.getByRole('button', { name: 'Remove subdomain' })
  await expect(confirm).toBeDisabled()
  await dialog.getByRole('textbox').fill('a-very-long-subdomain-for-a-couple-with-long-names')
  await expect(confirm).toBeEnabled()
})
