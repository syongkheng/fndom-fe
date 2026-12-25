import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'

const API = 'http://api.test.invalid'

/** A signed-in visitor; an admin also has one analytics dashboard, so the header gets every link. */
async function signIn(page: Page, roles: string[]) {
  await page.route(`${API}/**`, (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const data: Record<string, unknown> = {
      '/auth/verification': { exist: true, roles, username: 'demo' },
      '/analytics/systems': roles.length ? [{ key: 'fndom', name: 'fndom' }] : [],
    }
    return route.fulfill({ headers, json: { data: data[pathname] ?? [] } })
  })
}

test('the home page has one card for each site', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.tile-title')).toHaveText(['Wedding', 'Budget', 'House'])
  await expect(page.getByRole('link', { name: /^Wedding/ })).toHaveAttribute(
    'href',
    'https://wedding.awense.com',
  )
})

test('the Budget and House cards lead to their sites', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('link', { name: /^Budget/ })).toHaveAttribute(
    'href',
    'https://budget.awense.com',
  )
  await expect(page.getByRole('link', { name: /^House/ })).toHaveAttribute(
    'href',
    'https://house.awense.com',
  )
})

test('the header’s Budget link leaves for the budget site', async ({ page }) => {
  await signIn(page, [])
  await page.goto('/')
  const link = page.locator('.primary-link', { hasText: 'Budget' })
  // the request is enough: the fixtures let nothing out
  const request = page.waitForRequest('https://budget.awense.com/')
  await link.click()
  await request
})

for (const [name, width, link] of [
  ['header link', 1280, '.primary-link'],
  ['phone tab', 390, '.tabbar .tab'],
] as const) {
  test(`the House ${name} leaves for the house site`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 })
    await page.goto('/')
    const request = page.waitForRequest('https://house.awense.com/')
    await page.locator(link, { hasText: 'House' }).click()
    await request
  })
}

test('the cards stack on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  await expect(page.locator('.tile')).toHaveCount(3)
  const boxes = await page.locator('.tile').evaluateAll((cards) =>
    cards.map((card) => {
      const { left, width } = card.getBoundingClientRect()
      return { left: Math.round(left), width: Math.round(width) }
    }),
  )
  expect(new Set(boxes.map((box) => JSON.stringify(box))).size).toBe(1)
})

for (const [name, roles] of [
  ['user', []],
  ['admin', ['SYSTEM_R5']],
] as const) {
  test(`the header fits a signed-in ${name}`, async ({ page }) => {
    await signIn(page, [...roles])
    for (const width of [1280, 1024, 961, 820]) {
      await page.setViewportSize({ width, height: 800 })
      await page.goto('/')
      // below 961px the links are in the menu
      const link = page.locator('.primary-link', { hasText: 'Workbench' })
      await expect(link).toBeVisible({ visible: width > 960 })
      await expect(page.locator('.tile', { hasText: 'House' })).toBeVisible()
      const overflow = await page.evaluate(() => {
        const rect = (s: string) => document.querySelector(s)!.getBoundingClientRect()
        return {
          page: document.documentElement.scrollWidth - window.innerWidth,
          header: rect('.nav-links').right - window.innerWidth,
          wrapped: [...document.querySelectorAll<HTMLElement>('.primary-link')].some(
            (el) => el.offsetHeight > 40,
          ),
        }
      })
      expect(overflow.page, `${width}`).toBeLessThanOrEqual(0)
      expect(overflow.header, `${width}`).toBeLessThanOrEqual(0)
      expect(overflow.wrapped, `${width}`).toBe(false)
    }
  })
}
