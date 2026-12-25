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

test('the main home page has no guestbook entry', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.tile-title')).toHaveText(['Flat plan', 'Payments', 'Surprise me'])
  await expect(page.getByText(/guestbook/i)).toHaveCount(0)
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
      await expect(page.locator('.tile', { hasText: 'Flat plan' })).toBeVisible()
      await expect(page.getByText(/guestbook/i)).toHaveCount(0)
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
