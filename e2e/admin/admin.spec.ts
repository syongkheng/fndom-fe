import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'

const API = 'http://api.test.invalid'
const STEP_UP_REQUEST = '/auth/admin/step-up/request'
const STEP_UP_VERIFY = '/auth/admin/step-up/verify'

const log = {
  t: Date.parse('2026-12-26T04:00:00Z'),
  id: 'req_0a1b2c3d4e5f',
  method: 'POST',
  path: '/applepay/card-label/12***',
  status: 500,
  errorCode: null,
  ms: 41,
  ip: '203.0.113.7',
  userId: 'Ab3dE9fG',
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

const user = {
  id: log.userId,
  username: 'a-very-long-username-that-has-to-wrap-on-a-phone',
  email: 'a-very-long-address-that-has-to-wrap@example.com',
  system: 'fnd',
  roles: ['SYSTEM_R5', 'TRAVEL_R4'],
  state: 'ACTIVE',
  lastLoggedInDt: null,
  createdDt: 1,
}

/** Goes to an owner page the way a fresh tab does: through the emailed code. */
async function openUnlocked(page: Page, path: string) {
  await page.goto(path)
  await expect(page).toHaveURL(/\/unlock\?redirect=/)
  await page.getByRole('button', { name: 'Email me a code' }).click()
  for (const [i, digit] of [...'123456'].entries())
    await page.locator('.otp-cell').nth(i).fill(digit)
  await expect(page).not.toHaveURL(/\/unlock/)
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
      'access-control-allow-headers': 'content-type, x-csrf-token, x-admin-step-up',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    asked.push(pathname)
    // the owner's addresses want the token earned on the unlock page
    const open = ['/auth/verification', STEP_UP_REQUEST, STEP_UP_VERIFY]
    if (!open.includes(pathname) && request.headers()['x-admin-step-up'] !== 'stepped-up') {
      return route.fulfill({
        status: 403,
        headers,
        json: { data: { code: 'admin_step_up_required' } },
      })
    }
    const data: Record<string, unknown> = {
      '/auth/verification': { exist: roles !== null, roles: roles ?? [], username: 'demo' },
      [STEP_UP_REQUEST]: { sent: true, resendInSeconds: 60 },
      [STEP_UP_VERIFY]: { token: 'stepped-up', expiresAt: Date.now() + 3_600_000 },
      '/domains': domains,
      '/auth/admin/users': [user],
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
    '/unlock',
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
  await expect(page.locator('.card')).toHaveCount(6)

  await openUnlocked(page, `/logs?requestId=${log.id}`)
  await expect(page).toHaveURL(`/logs?requestId=${log.id}`)
  await expect(page.locator('.detail code')).toHaveText(log.id)
  await expect(page.locator('.detail pre')).toContainText('Connection lost')
})

test('a long method stays inside its column in the request log', async ({ page }) => {
  await stubApi(page, ['SYSTEM_R5'])
  await page.route(`${API}/auth/admin/request-logs?**`, (route) =>
    route.fulfill({
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
      json: {
        data: {
          items: [{ ...log, method: 'OPTIONS', source: 'budget', status: 403 }],
          nextCursor: null,
        },
      },
    }),
  )
  await openUnlocked(page, '/logs')

  for (const width of [320, 390, 800, 1280]) {
    await page.setViewportSize({ width, height: 800 })
    const method = (await page.locator('.log-row .method').boundingBox())!
    const source = (await page.locator('.log-row .source').boundingBox())!
    expect(
      await page.locator('.log-row .method').evaluate((el) => el.scrollWidth - el.clientWidth),
      `${width}px`,
    ).toBeLessThanOrEqual(0)
    expect(method.x + method.width, `${width}px`).toBeLessThanOrEqual(source.x)
  }
})

test('an owner page calls nothing until the code is in, and a reload asks again', async ({
  page,
}) => {
  const asked = await stubApi(page, ['SYSTEM_R5'])
  const adminCalls = () => asked.filter((path) => path !== '/auth/verification')

  await page.goto('/users')
  await expect(page).toHaveURL('/unlock?redirect=/users')
  await expect(page.getByRole('button', { name: 'Email me a code' })).toBeVisible()
  expect(adminCalls()).toEqual([])
  await page.reload()
  await expect(page.getByRole('button', { name: 'Email me a code' })).toBeVisible()
  expect(adminCalls()).toEqual([])

  await openUnlocked(page, '/users')
  await expect(page.locator('.users-counts')).toBeVisible()
  await page.reload()
  await expect(page).toHaveURL('/unlock?redirect=/users')
})

for (const width of [320, 390, 800, 1280]) {
  test(`the unlock page fits a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await stubApi(page, ['SYSTEM_R5'])
    await page.goto('/logs')
    await page.getByRole('button', { name: 'Email me a code' }).click()
    await expect(page.locator('.otp-cell')).toHaveCount(6)
    const panel = (await page.locator('.unlock .panel').boundingBox())!
    for (const cell of await page.locator('.otp-cell').all()) {
      const box = (await cell.boundingBox())!
      expect(box.x).toBeGreaterThanOrEqual(panel.x)
      expect(box.x + box.width).toBeLessThanOrEqual(panel.x + panel.width)
    }
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
    ).toBeLessThanOrEqual(0)
  })

  test(`the owner's pages fit a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await stubApi(page, ['SYSTEM_R5'])
    for (const [path, ready] of [
      ['/', '.card'],
      [`/logs?requestId=${log.id}`, '.detail'],
      ['/users', '.user-row'],
      ['/domains', '.domain-list'],
    ]) {
      if (path === '/') await page.goto(path)
      else await openUnlocked(page, path!)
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
  await openUnlocked(page, '/domains')
  await expect(page.locator('.domain')).toHaveCount(2)
  await expect(page.locator('.domain').first().locator('.remove')).toHaveCount(0)

  await page.locator('.remove').click()
  const dialog = page.getByRole('dialog')
  const confirm = dialog.getByRole('button', { name: 'Remove subdomain' })
  await expect(confirm).toBeDisabled()
  await dialog.getByRole('textbox').fill('a-very-long-subdomain-for-a-couple-with-long-names')
  await expect(confirm).toBeEnabled()
})
