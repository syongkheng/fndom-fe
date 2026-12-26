import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'

const API = 'http://api.test.invalid'

const transaction = {
  id: 'tx-1',
  amount: 12.3,
  currency: 'SGD',
  merchant: 'Demo Cafe',
  name: null,
  source: 'manual',
  cardLast4: null,
  cardLabel: null,
  occurredDt: Date.now(),
  createdDt: Date.now(),
}

/** Just enough backend; `signedIn` is what the session check answers. */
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
    const data: Record<string, unknown> = {
      '/auth/verification': { exist: signedIn, roles: [], username: 'demo' },
      '/applepay': [transaction],
      '/ss-key/api-key': { hasKey: true, name: 'Phone', createdDt: Date.now(), keyHint: 'a1b2c' },
    }
    return route.fulfill({ headers, json: { data: data[pathname] ?? [] } })
  })
}

test.describe('budget site', () => {
  test('shows a signed-out visitor the setup guide and a sign-in button', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/')

    await expect(page).toHaveTitle('Awense Budget')
    await expect(page.locator('.header .brand')).toHaveText('Awense Budget')
    await expect(page.getByRole('heading', { name: 'How to set this up' })).toBeVisible()
    // the guide is folded away until the button at the top asks for it
    await expect(page.locator('.endpoint-path')).toBeHidden()
    await page.getByRole('button', { name: 'How to set it up' }).click()
    await expect(page.locator('.endpoint-path')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'How to set this up' })).toBeInViewport()
    await expect(page.locator('.setup-steps > li')).toHaveCount(4)
    await expect(page.locator('.endpoint-path')).toContainText('/v2/ss/ap/sms')
    await expect(page.locator('.setup-consent')).toContainText('you agree')
    await expect(page.locator('.setup-consent a')).toHaveAttribute('href', '/privacy')
    for (const control of [
      '.bank-guide-selector .el-radio-button__inner',
      '.bank-guide-shortcut-link',
    ]) {
      const box = await page.locator(control).first().boundingBox()
      expect(box!.height, control).toBeGreaterThanOrEqual(44)
    }
    for (const image of await page.locator('.setup-guide-image img').all()) {
      await expect(image).toHaveAttribute('loading', 'lazy')
    }
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.primary-link, .tabbar, .page-back')).toHaveCount(0)
    await expect(page.locator('footer .footer-link')).toHaveText([
      'Back to awense.com',
      'Profile',
      'Privacy Policy',
    ])

    await page.locator('.signin').getByRole('button', { name: 'Login' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
  })

  test('speaks Chinese', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('fndom-locale', 'zh'))
    await stubApi(page, false)
    await page.goto('/')

    await expect(page.getByText('登录后查看你的消费记录。')).toBeVisible()
    await expect(page.getByRole('heading', { name: '如何设置' })).toBeVisible()
  })

  test('sends other pages home and asks for sign-in on guarded ones', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/apple-pay')
    await expect(page).toHaveURL('/')
    await expect(page.locator('.signin')).toBeVisible()

    for (const path of ['/ss-key', '/profile']) {
      await page.goto(path)
      await expect(page.getByRole('dialog'), path).toBeVisible()
      await expect(page.locator('.signin'), path).toBeVisible()
    }
  })

  test('shows a signed-in visitor their spending and their API key', async ({ page }) => {
    await stubApi(page, true)
    await page.goto('/')
    await expect(page.getByRole('cell', { name: 'Demo Cafe' })).toBeVisible()
    await expect(page.locator('.signin')).toHaveCount(0)

    await page.goto('/ss-key')
    await expect(page).toHaveURL('/ss-key')
    await expect(page.getByRole('heading', { name: 'Siri Shortcuts API Key' })).toBeVisible()
    await expect(page.getByText('ss_a1b2c…')).toBeVisible()
  })

  test('leads back to awense.com from the footer', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/')
    // the request is enough: the fixtures let nothing out
    const request = page.waitForRequest('https://awense.com/')
    await page.getByRole('button', { name: 'Back to awense.com' }).click()
    await request
  })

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

      await page.getByRole('button', { name: 'Open menu' }).click()
      const menu = page.getByRole('dialog', { name: 'Menu' })
      await expect(menu.getByRole('link', { name: 'Privacy Policy' })).toBeVisible()
      await expect(menu.getByRole('link')).toHaveCount(1)
    })
  }
})

test.describe('transaction sheet on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('Remove and Done can be tapped', async ({ page }) => {
    await stubApi(page, true)
    await page.goto('/')
    await page.locator('.tx-row').first().click()
    const sheet = page.locator('.el-drawer.tx-sheet')
    await expect(sheet).toBeVisible()

    for (const name of ['Remove', 'Done']) {
      const button = sheet.getByRole('button', { name })
      await expect(button).toBeVisible()
      // trial click: waits for the slide-in to settle and fails if anything covers the button
      await button.click({ trial: true })
    }
  })
})
