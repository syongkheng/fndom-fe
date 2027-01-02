import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'

const API = 'http://api.test.invalid'

/** A shared house: one king bed. */
const layout = {
  version: 1,
  plan: 'HDB 5-room',
  custom: [],
  items: [
    { uid: 'bed', catalogId: 'king', name: 'King bed', w: 1.83, d: 1.98, h: 0.6, category: 'Bedroom', x: 14, y: 1.8, rot: 90 },
  ],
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
    if (pathname === '/house/view/revoked') return route.fulfill({ status: 404, headers, json: {} })
    const share = { token: 'tok123', name: 'Our first home', itemCount: 1, createdAt: Date.now() }
    const data: Record<string, unknown> = {
      '/auth/verification': { exist: signedIn, roles: [], username: 'demo' },
      '/house-layout': { layouts: [] },
      '/house/share': request.method() === 'POST' ? share : { shares: [] },
      '/house/view/tok123': { name: share.name, data: layout },
    }
    return route.fulfill({ headers, json: { data: data[pathname] ?? [] } })
  })
}

/** Puts a layout in the browser, under the key the planner has always used. */
const seedDraft = (page: Page) =>
  page.addInitScript(
    (text) => localStorage.setItem('fndom-house-layout-v1', text),
    JSON.stringify(layout),
  )

const openMenu = async (page: Page) => {
  await page.getByRole('button', { name: 'Open menu' }).click()
  return page.getByRole('dialog', { name: 'Menu' })
}

const planner = (page: Page) => page.locator('.house-planner')
const landing = (page: Page) => page.locator('.house-landing')
const siteFooter = (page: Page) => page.locator('footer.footer')

test.describe('house site', () => {
  test('opens on the planner for a returning visitor, without signing in', async ({ page }) => {
    await stubApi(page, false)
    await seedDraft(page)
    await page.goto('/')

    await expect(page).toHaveTitle('Awense House')
    await expect(page.locator('.header .brand')).toHaveText('Awense House')
    await expect(planner(page).locator('canvas')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Furniture (1)' })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.primary-link, .tabbar')).toHaveCount(0)
    await expect(siteFooter(page)).toHaveCount(0)
  })

  test('sends the planner’s old address home', async ({ page }) => {
    await stubApi(page, false)
    await seedDraft(page)
    await page.goto('/house')
    await expect(page).toHaveURL('/')
    await expect(planner(page)).toBeVisible()
  })

  test('opens sign-in over the planner', async ({ page }) => {
    await stubApi(page, false)

    for (const path of ['/?showLogin=true', '/profile']) {
      await page.goto(path)
      await expect(page.locator('.login-dialog'), path).toBeVisible()
      await expect(planner(page), path).toBeVisible()
      await expect(page).toHaveURL('/')
    }
  })

  test('leads back to awense.com from the menu, on a wide screen too', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/')
    const menu = await openMenu(page)

    await expect(menu.getByRole('link')).toHaveText([
      'About this planner',
      'Rail Green in 3D',
      'Privacy Policy',
      'Back to awense.com',
    ])
    // the request is enough: the fixtures let nothing out
    const request = page.waitForRequest('https://awense.com/')
    await menu.getByRole('link', { name: 'Back to awense.com' }).click()
    await request
  })

  test('has a footer with the way back on its other pages', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/privacy')
    await expect(siteFooter(page).locator('.footer-link')).toHaveText([
      'Back to awense.com',
      'Profile',
      'Privacy Policy',
    ])
  })

  test('shows a shared house read-only and keeps the visitor’s own draft', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/house/view/tok123')

    await expect(page.locator('.shared strong')).toHaveText('Our first home')
    await expect(page.getByText('Read-only view')).toBeVisible()
    await expect(page.locator('.shared canvas')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Furniture (1)' })).toBeVisible()

    await page.getByRole('button', { name: 'Open the planner' }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('button', { name: 'Furniture (0)' })).toBeVisible()
    expect(await page.evaluate(() => localStorage.getItem('fndom-house-layout-v1'))).not.toContain('"bed"')
  })

  test('says so when a share link no longer works', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/house/view/revoked')
    await expect(page.getByText('This link is not available. It may have been revoked.')).toBeVisible()
  })

  test('makes share links on its own address', async ({ page, baseURL }) => {
    await stubApi(page, true)
    await seedDraft(page)
    await page.goto('/')
    await page.locator('.toolbar').getByRole('button', { name: 'Share' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Create link' }).click()

    await expect(page.getByRole('dialog').locator('.made input')).toHaveValue(
      `${baseURL}/house/view/tok123`,
    )
  })

  test('puts the mirror image, and nothing else about the flat, in a link', async ({
    page,
    baseURL,
  }) => {
    await stubApi(page, true)
    await seedDraft(page)
    await page.addInitScript(() =>
      localStorage.setItem('fndom-house-facing', '{"kind":"manual","bearing":207,"mirrored":true}'),
    )
    await page.goto('/')
    await page.locator('.toolbar').getByRole('button', { name: 'Share' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Create link' }).click()

    await expect(page.getByRole('dialog').locator('.made input')).toHaveValue(
      `${baseURL}/house/view/tok123?mirrored=1`,
    )
  })

  test('opens a mirrored flat mirrored for whoever gets the link', async ({ page }) => {
    await stubApi(page, false)
    const bed = page.locator('.shared .item-label')
    /** Which half of the view the bed's name is in. */
    const side = async () => {
      const label = (await bed.boundingBox())!
      const view = (await page.locator('.shared canvas').boundingBox())!
      return label.x + label.width / 2 < view.x + view.width / 2 ? 'left' : 'right'
    }

    await page.goto('/house/view/tok123')
    await expect(bed).toBeVisible()
    await expect.poll(side).toBe('right')
    await expect(page.locator('.shared .mirror')).toHaveCount(0)

    await page.goto('/house/view/tok123?mirrored=1')
    await expect(page.locator('.shared .mirror')).toHaveText('Mirror image')
    await expect(bed).toBeVisible()
    await expect.poll(side).toBe('left')
    // the visitor has said nothing about their own flat, and still has not
    expect(await page.evaluate(() => localStorage.getItem('fndom-house-facing'))).toBeNull()
  })

  test('speaks Chinese', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('fndom-locale', 'zh'))
    await stubApi(page, false)
    await page.goto('/')
    await expect(page.getByRole('heading', { name: '买家具前，先摆摆看' })).toBeVisible()

    await page.getByRole('button', { name: '开始摆放' }).click()
    await expect(page.getByText('平面图还是空的')).toBeVisible()
    await expect(page.getByRole('button', { name: '登录' })).toBeVisible()
  })

  test('explains itself on a first visit, and remembers once started', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/')

    await expect(
      page.getByRole('heading', { name: 'Try your furniture before you buy it' }),
    ).toBeVisible()
    await expect(page.getByRole('img', { name: /Floor plan/ })).toBeVisible()
    await expect(page.locator('canvas')).toHaveCount(0)
    await expect(siteFooter(page)).toHaveCount(0)
    await expect(landing(page).getByRole('link', { name: 'Privacy Policy' })).toHaveAttribute(
      'href',
      '/privacy',
    )

    await page.getByRole('button', { name: 'Start planning' }).click()
    await expect(planner(page).locator('canvas')).toBeVisible()
    await expect(page).toHaveURL('/')

    await page.reload()
    await expect(planner(page).locator('canvas')).toBeVisible()
  })

  test('scrolls the explanation from the keyboard, without a click first', async ({ page }) => {
    await stubApi(page, false)
    await page.goto('/')
    await expect(landing(page).getByRole('heading', { level: 1 })).toBeVisible()

    await page.keyboard.press('PageDown')
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)

    await page.keyboard.press('End')
    const privacy = landing(page).getByRole('link', { name: 'Privacy Policy' })
    await expect(privacy).toBeInViewport()
    // the darker red: the app's own is only 3.7:1 on the page
    await expect(privacy).toHaveCSS('color', 'rgb(210, 54, 31)')

    // and the page it leads to opens at its top
    await privacy.click()
    await expect(page).toHaveURL('/privacy')
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
  })

  test('takes a signed-in visitor straight to the planner', async ({ page }) => {
    await stubApi(page, true)
    await page.goto('/')
    await expect(planner(page).locator('canvas')).toBeVisible()
    await expect(landing(page)).toHaveCount(0)
  })

  test('keeps the explanation at /about, a menu tap away', async ({ page }) => {
    await stubApi(page, false)
    await seedDraft(page)
    await page.goto('/')
    const menu = await openMenu(page)
    await menu.getByRole('link', { name: 'About this planner' }).click()

    await expect(page).toHaveURL('/about')
    await expect(landing(page)).toBeVisible()
    await page.getByRole('button', { name: 'Start planning' }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('button', { name: 'Furniture (1)' })).toBeVisible()
  })

  for (const width of [320, 360, 800]) {
    test(`fits the first visit on a ${width}px screen, scrolling to its end`, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 })
      await stubApi(page, false)
      await page.goto('/')
      await expect(landing(page)).toBeVisible()

      const sideways = await page.evaluate(() => {
        const box = document.querySelector('.house-landing')!
        return [
          box.scrollWidth - box.clientWidth,
          document.documentElement.scrollWidth - window.innerWidth,
        ]
      })
      expect(sideways).toEqual([0, 0])
      await landing(page).getByRole('link', { name: 'Privacy Policy' }).scrollIntoViewIfNeeded()
      await expect(landing(page).getByRole('link', { name: 'Privacy Policy' })).toBeInViewport()
    })
  }

  for (const [width, height] of [
    [320, 640],
    [390, 844],
  ]) {
    test(`fills a ${width}×${height} phone, with no room kept for a tab bar`, async ({ page }) => {
      await page.setViewportSize({ width, height })
      await stubApi(page, false)
      await seedDraft(page)
      await page.goto('/')
      await expect(planner(page).locator('canvas')).toBeVisible()

      // from the header to the bottom of the screen, and nothing to scroll
      expect(await planner(page).boundingBox()).toEqual({ x: 0, y: 64, width, height: height - 64 })
      const overflow = await page.evaluate(() => [
        document.documentElement.scrollWidth - window.innerWidth,
        document.documentElement.scrollHeight - window.innerHeight,
      ])
      expect(overflow).toEqual([0, 0])
      const info = (await planner(page).locator('.info').boundingBox())!
      expect(info.y + info.height).toBe(height)

      const outside = await page.evaluate(() =>
        [...document.querySelectorAll('.header *')]
          .filter((el) => {
            const r = el.getBoundingClientRect()
            return r.width > 0 && (r.left < 0 || r.right > window.innerWidth)
          })
          .map((el) => el.outerHTML.slice(0, 80)),
      )
      expect(outside).toEqual([])
    })
  }
})
