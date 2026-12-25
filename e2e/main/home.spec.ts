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
