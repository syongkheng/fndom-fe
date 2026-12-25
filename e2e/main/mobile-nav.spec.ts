import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'

const API = 'http://api.test.invalid'

async function openMenu(page: Page) {
  await page.getByRole('button', { name: 'Open menu' }).click()
  const menu = page.getByRole('dialog', { name: 'Menu' })
  await expect(menu).toBeVisible()
  return menu
}

// True when the topmost element at the middle of `selector` belongs to `owner`.
const hitAtCentreOf = (page: Page, selector: string, owner: string) =>
  page.evaluate(
    ([target, expected]) => {
      const r = document.querySelector(target)!.getBoundingClientRect()
      return !!document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest(expected)
    },
    [selector, owner],
  )

for (const width of [320, 360]) {
  test.describe(`${width}px wide`, () => {
    test.use({ viewport: { width, height: 640 } })

    test('the header fits and the menu covers the tab bar', async ({ page }) => {
      await page.goto('/')
      await expect(page.locator('.header')).toBeVisible()

      const outside = await page.evaluate(() =>
        [...document.querySelectorAll('.header *')]
          .filter((el) => {
            const r = el.getBoundingClientRect()
            return r.width > 0 && (r.left < 0 || r.right > window.innerWidth)
          })
          .map((el) => el.outerHTML.slice(0, 80)),
      )
      expect(outside).toEqual([])

      const narrow = width < 360
      await expect(page.locator('.header .lang-toggle')).toBeVisible({ visible: !narrow })
      await expect(page.locator('.header .theme-btn')).toBeVisible({ visible: !narrow })

      const menu = await openMenu(page)
      await expect(menu.getByRole('link', { name: 'Workbench' })).toBeVisible()
      await expect(menu.getByRole('link', { name: 'House' })).toBeVisible()
      await expect(menu.getByRole('button', { name: 'Login' })).toBeVisible()
      // probe a tab, not the bar's middle: the dev server puts the Vue DevTools button there
      await expect.poll(() => hitAtCentreOf(page, '.tabbar .tab', '.el-overlay')).toBe(true)

      const chinese = menu.getByRole('button', { name: '中' })
      if (!narrow) {
        await expect(chinese).toBeHidden()
        return
      }
      for (const control of await menu.locator('.menu-item, .lang-btn').all()) {
        // layout height: unaffected by the dialog's opening animation
        expect(await control.evaluate((el: HTMLElement) => el.offsetHeight)).toBeGreaterThanOrEqual(
          44,
        )
      }
      await menu.getByRole('button', { name: 'Toggle light / dark theme' }).click()
      await chinese.click()
      // the menu stays open, now in Chinese
      const translated = page.getByRole('dialog', { name: '菜单' })
      await expect(translated.getByRole('button', { name: '中' })).toHaveAttribute(
        'aria-pressed',
        'true',
      )
    })
  })
}

test.describe('phone menu login', () => {
  test.use({ viewport: { width: 360, height: 640 } })

  test('closing the login dialog returns focus to the menu button', async ({ page }) => {
    await page.goto('/')
    const menu = await openMenu(page)
    await menu.getByRole('button', { name: 'Login' }).click()

    await expect(menu).toBeHidden()
    const login = page.locator('.login-dialog')
    await expect(login).toBeVisible()
    await login.getByRole('button', { name: 'Close', exact: true }).click()

    await expect(page.getByRole('button', { name: 'Open menu' })).toBeFocused()
  })
})

test.describe('Apple Pay transaction sheet', () => {
  test.use({ viewport: { width: 390, height: 844 } })

  test('Remove and Done are not covered by the tab bar', async ({ page }) => {
    const now = Date.now()
    const transaction = {
      id: 'tx-1',
      amount: 12.3,
      currency: 'SGD',
      merchant: 'Demo Cafe',
      name: null,
      source: 'manual',
      cardLast4: null,
      cardLabel: null,
      occurredDt: now,
      createdDt: now,
    }
    await page.route(`${API}/**`, (route) => {
      const { pathname } = new URL(route.request().url())
      const headers = {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type, x-csrf-token',
      }
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      const data =
        pathname === '/auth/verification'
          ? { exist: true, roles: [], username: 'demo' }
          : pathname === '/applepay'
            ? [transaction]
            : []
      return route.fulfill({ headers, json: { data } })
    })

    await page.goto('/apple-pay')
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
