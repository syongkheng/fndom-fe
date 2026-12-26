import { expect, test } from '../fixtures'

test('the home page opens without the API', async ({ page }) => {
  await page.goto('/')
  await expect(page).toHaveTitle(/Awense/)
  await expect(page.locator('#app')).not.toBeEmpty()
  await expect(page.getByRole('link').first()).toBeVisible()
})

test('other servers are out of reach, also on this computer', async ({ page }) => {
  await page.goto('/')
  for (const url of ['http://localhost:3000/', 'https://api.awense.com/connectivity']) {
    const reached = await page.evaluate((u) => fetch(u, { mode: 'no-cors' }).then(() => true, () => false), url)
    expect(reached, url).toBe(false)
  }
})

test('a signed-out visitor is told what the three sites are', async ({ page }) => {
  await page.goto('/')

  await expect(
    page.getByRole('heading', { level: 1, name: 'Help with your wedding, money and home' }),
  ).toBeVisible()
  await expect(page.getByText('Hosts need an account. Guests don’t.')).toBeVisible()
  await expect(page.getByText('No account needed to try.')).toBeVisible()
  await expect(page.getByText('No ads, and we do not sell your data.')).toBeVisible()

  await page.locator('.signin').getByRole('button', { name: 'Login' }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
})

test('the footer opens the privacy policy at its top', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto('/')
  await page.locator('footer').getByRole('button', { name: 'Privacy Policy' }).click()

  await expect(page.getByRole('heading', { level: 1, name: 'Privacy Policy' })).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test('a signed-in visitor gets their sites, not the explanation', async ({ page }) => {
  await page.route('http://api.test.invalid/**', (route) => {
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const data = route.request().url().endsWith('/auth/verification')
      ? { exist: true, roles: [], username: 'demo' }
      : []
    return route.fulfill({ headers, json: { data } })
  })
  await page.goto('/')

  await expect(page.locator('.tile')).toHaveCount(3)
  await expect(page.locator('.landing')).toHaveCount(0)
  await expect(page.locator('.hero')).toBeVisible()
})

for (const width of [320, 360, 800]) {
  test(`the front page fits a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 700 })
    await page.goto('/')
    await expect(page.locator('.signin')).toBeVisible()
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    )
    expect(sideways).toBeLessThanOrEqual(0)
  })
}
