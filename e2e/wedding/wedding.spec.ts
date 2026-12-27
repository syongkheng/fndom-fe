import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'

const API = 'http://api.test.invalid'
const shots = process.env.GUESTBOOK_SHOTS

const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true })
}

/** Just enough backend for the owner's list; `signedIn` is what the session check answers. */
async function stubApi(page: Page, signedIn: boolean) {
  await page.route(`${API}/**`, (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const book = {
      id: 5,
      title: 'Mei & Jun',
      tableCount: 12,
      isOpen: true,
      isPaused: false,
      guestCount: 1,
      messageCount: 1,
      createdAt: 0,
    }
    const data: Record<string, unknown> = {
      '/auth/verification': { exist: signedIn, roles: [], username: 'demo' },
      '/analytics/systems': [],
      '/guestbook/admin/events': { guestbooks: [book], maxGuestbooks: 5 },
    }
    return route.fulfill({ headers, json: { data: data[pathname] ?? [] } })
  })
}

test.describe('wedding site', () => {
  test('greets a signed-out visitor with an intro and a sign-in button', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/')

    await expect(page).toHaveTitle('Awense Wedding')
    await expect(page.locator('.header .brand')).toHaveText('Awense Wedding')
    await expect(page.getByText('A live guestbook for your celebration.')).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.primary-link, .tabbar, .page-back')).toHaveCount(0)
    await expect(page.locator('footer .footer-link')).toHaveText(['Profile', 'Privacy Policy'])
    await shot(page, 'wedding-home')

    await page.locator('.signin').getByRole('button', { name: 'Login' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('plays a demo of the big screen in a new tab', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/')
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Your guests’ messages, live on the big screen',
      }),
    ).toBeVisible()

    const popup = page.waitForEvent('popup')
    await page.getByRole('link', { name: 'Watch a demo' }).click()
    const wall = await popup
    await expect(wall).toHaveURL(/\/guestbook\/wall\?demo&show/)
    await expect(wall.locator('canvas').first()).toBeVisible()
  })

  test('sends other pages home and asks for sign-in on guarded ones', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/house')
    await expect(page).toHaveURL('/')
    await expect(page.locator('.signin')).toBeVisible()

    await page.goto('/profile')
    await expect(page.getByRole('dialog')).toBeVisible()
    await expect(page.locator('.signin')).toBeVisible()
  })

  test('lists a signed-in owner’s guestbooks at both /guestbook and /', async ({ page }) => {
    await stubApi(page, true)
    await page.goto('/guestbook')

    await expect(page).toHaveURL('/')
    await expect(page.locator('.book')).toHaveCount(1)
    await expect(page.locator('.signin')).toHaveCount(0)
    await shot(page, 'wedding-list')
  })

  for (const width of [320, 360]) {
    test(`keeps the two wishes on the big screen apart at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 })
      await stubApi(page, false)
      await page.goto('/')
      await expect(page.locator('.art-bubble')).toHaveCount(2)

      const [first, second] = await page
        .locator('.art-bubble')
        .evaluateAll((bubbles) => bubbles.map((b) => b.getBoundingClientRect().toJSON()))
      expect(second.top).toBeGreaterThanOrEqual(first.bottom)
    })
  }

  for (const width of [320, 360, 800]) {
    test(`fits a ${width}px screen, with no room kept for a tab bar`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 })
      await stubApi(page, false)
      await page.goto('/')
      await expect(page.locator('.signin')).toBeVisible()

      const outside = await page.evaluate(() =>
        [...document.querySelectorAll('.header *')]
          .filter((el) => {
            const r = el.getBoundingClientRect()
            return r.width > 0 && (r.left < 0 || r.right > window.innerWidth)
          })
          .map((el) => el.outerHTML.slice(0, 80)),
      )
      expect(outside).toEqual([])
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(sideways).toBeLessThanOrEqual(0)
      await expect(page.locator('main')).toHaveCSS('padding-bottom', '0px')
      await shot(page, `wedding-${width}`)

      await page.getByRole('button', { name: 'Open menu' }).click()
      const menu = page.getByRole('dialog', { name: 'Menu' })
      await expect(menu.getByRole('link', { name: 'Privacy Policy' })).toBeVisible()
      await expect(menu.getByRole('link')).toHaveCount(1)
    })
  }
})
