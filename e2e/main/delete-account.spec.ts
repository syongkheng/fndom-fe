import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'

const API = 'http://api.test.invalid'
const PASSWORD = 'Str0ng!pass'
const shots = process.env.DELETE_ACCOUNT_SHOTS

const shot = async (page: Page, name: string) => {
  if (!shots) return
  await page.waitForTimeout(500) // let dialogs finish fading in
  await page.screenshot({ path: `${shots}/${name}.png` })
}

const CODE = '123456'

/**
 * A signed-in account whose deletion needs PASSWORD and then CODE, and whose own guestbook has secret
 * notes; records what is posted.
 */
async function stubApi(page: Page, roles: string[] = []) {
  const posted: { path: string; body: Record<string, unknown> }[] = []
  let deleted = false
  await page.route(`${API}/**`, (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (request.method() === 'POST') posted.push({ path: pathname, body: request.postDataJSON() })
    const refuse = (status: number, code: string) =>
      route.fulfill({ status, headers, json: { code: status, data: { code } } })
    if (pathname === '/auth/account/delete/check') {
      const guestbook = {
        id: 7,
        title: 'Mei and Jun',
        secretNoteCount: 3,
        isCouple: true,
        outcome: 'deleted',
      }
      return route.fulfill({ headers, json: { data: { guestbooks: [guestbook] } } })
    }
    if (pathname === '/auth/account/delete/code') {
      if (request.postDataJSON().password !== PASSWORD) {
        return refuse(401, 'invalid_login_credentials')
      }
      return route.fulfill({ headers, json: { data: { sent: true, resendInSeconds: 60 } } })
    }
    if (pathname === '/auth/account/delete') {
      if (request.postDataJSON().code !== CODE) return refuse(400, 'invalid_step_up_code')
      deleted = true
      return route.fulfill({ headers, json: { data: { deleted: true } } })
    }
    const session = deleted ? { exist: false } : { exist: true, username: 'demo', roles }
    return route.fulfill({
      headers,
      json: { data: pathname === '/auth/verification' ? session : {} },
    })
  })
  return { posted: (path: string) => posted.filter((p) => p.path === path).map((p) => p.body) }
}

for (const [size, width, height] of [
  ['narrow', 320, 640],
  ['wide', 1280, 800],
] as const) {
  test.describe(`deleting the account, ${size}`, () => {
    test.use({ viewport: { width, height } })

    test('password, export tick and emailed code; then signed out and home', async ({ page }) => {
      const api = await stubApi(page)
      await page.goto('/profile')
      await page.evaluate(() => localStorage.setItem('ssApiKey', '"ss_test"'))
      const open = page.getByRole('button', { name: 'Delete account', exact: true })
      await open.scrollIntoViewIfNeeded()
      await shot(page, `profile-${size}`)
      await open.click()

      const dialog = page.getByRole('dialog', { name: 'Delete your account?' })
      await expect(dialog).toContainText('This is permanent')
      await expect(dialog).toContainText('can never be opened again')
      await shot(page, `dialog-${size}`)
      await expect(dialog.getByRole('link', { name: 'Open Mei and Jun' })).toHaveAttribute(
        'href',
        'https://wedding.awense.com/guestbook/7',
      )
      const send = dialog.getByRole('button', { name: 'Email me a code' })
      const password = dialog.getByLabel('Enter your password to confirm')
      const alert = dialog.getByRole('alert')
      // presses in the first half second are taken for the double tap that opened it
      await page.waitForTimeout(600)
      await password.fill('wrong')
      await send.click()
      await expect(alert).toHaveText('Please tick the box about your secret notes first.')
      const tick = dialog.locator('.el-checkbox')
      expect((await tick.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      await tick.scrollIntoViewIfNeeded()
      await shot(page, `dialog-notes-${size}`)
      await tick.click()
      await send.click()
      await expect(alert).toHaveText('Incorrect password.')
      await password.fill(PASSWORD)
      await send.click()

      const code = dialog.getByLabel('6-digit code')
      const confirm = dialog.getByRole('button', { name: 'Delete account permanently' })
      await expect(dialog.getByRole('button', { name: /Send another code in/ })).toBeDisabled()
      // the new step has its own half second
      await page.waitForTimeout(600)
      await code.fill('000000')
      await confirm.click()
      await expect(alert).toHaveText('That code is not right.')
      await expect(page).toHaveURL(/\/profile$/)
      await shot(page, `dialog-code-${size}`)

      const sideways = () =>
        page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
      expect(await sideways()).toBe(false)
      const box = (await confirm.boundingBox())!
      expect(box.height).toBeGreaterThanOrEqual(44)
      expect(box.x).toBeGreaterThanOrEqual(0)
      expect(box.x + box.width).toBeLessThanOrEqual(width)

      const visit = () => page.evaluate(() => sessionStorage.getItem('visitor_session_id'))
      const before = await visit()
      await code.fill(CODE)
      await confirm.click()

      await expect(page).toHaveURL(/\/$/)
      await expect(page.getByText('Your account has been deleted.')).toBeVisible()
      await shot(page, `done-${size}`)
      expect(api.posted('/auth/account/delete/code')).toEqual([
        { password: 'wrong' },
        { password: PASSWORD },
      ])
      expect(api.posted('/auth/account/delete')).toEqual([
        { password: PASSWORD, code: '000000' },
        { password: PASSWORD, code: CODE },
      ])
      expect(api.posted('/auth/logout')).toEqual([])
      expect(await page.evaluate(() => localStorage.getItem('ssApiKey'))).toBeNull()
      expect(await visit()).not.toBe(before)
      await expect(page.getByRole('button', { name: 'Log out' })).toHaveCount(0)
      // at the top of the landing page, not where the profile page was scrolled to
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
    })
  })
}

test('an owner is told why the account cannot be deleted', async ({ page }) => {
  await stubApi(page, ['SYSTEM_R5'])
  await page.goto('/profile')
  await expect(page.getByRole('button', { name: 'Delete account', exact: true })).toBeDisabled()
  await expect(page.getByText('An owner account can’t be deleted.')).toBeVisible()
})
