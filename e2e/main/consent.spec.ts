import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'

const API = 'http://api.test.invalid'
const shots = process.env.CONSENT_SHOTS

const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` })
}

/** Just enough backend. `session` is what the session check answers; records what is posted. */
async function stubApi(page: Page, session: object, answers: Record<string, unknown> = {}) {
  const posted: { path: string; body: Record<string, unknown> }[] = []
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
    const data: Record<string, unknown> = {
      '/auth/verification': session,
      '/auth/preflight': { exist: false },
      ...answers,
    }
    return route.fulfill({ headers, json: { data: data[pathname] ?? {} } })
  })
  return { posted: (path: string) => posted.filter((p) => p.path === path).map((p) => p.body) }
}

const VERSION = /^\d{4}-\d{2}-\d{2}$/
const signedOut = { exist: false }
const account = { exist: true, username: 'demo', roles: [] }

/** Opens the policy from a consent label; the box must be left as it was. */
async function readPolicy(page: Page, scope: ReturnType<Page['locator']>) {
  const link = scope.getByRole('link', { name: 'Privacy Policy' })
  const [opened] = await Promise.all([page.context().waitForEvent('page'), link.click()])
  await expect(opened).toHaveURL(/\/privacy$/)
  await opened.close()
  await expect(scope.getByRole('checkbox')).not.toBeChecked()
}

for (const [size, width, height] of [
  ['narrow', 320, 640],
  ['wide', 1280, 800],
] as const) {
  test.describe(`consent, ${size}`, () => {
    test.use({ viewport: { width, height } })

    test('holds the keyboard when asked right after signing in', async ({ page }) => {
      await stubApi(page, signedOut, {
        '/auth/preflight': { exist: true },
        '/auth/login': { ...account, consented: false },
      })
      await page.goto('/?showLogin=true')
      const login = page.getByRole('dialog')
      await login.getByPlaceholder('Email address').fill('old@example.com')
      await login.getByRole('button', { name: 'Continue' }).click()
      await login.getByPlaceholder('Password').fill('Str0ng!pass')
      await login.getByRole('button', { name: 'Log in' }).click()

      const dialog = page.getByRole('dialog', { name: 'One thing before you carry on' })
      await expect(dialog).toBeVisible()
      const inside = () => page.evaluate(() => !!document.activeElement?.closest('.consent-dialog'))
      // the login dialog, closing, must not take the focus back
      await expect.poll(inside).toBe(true)
      await page.waitForTimeout(500)
      for (let i = 0; i < 8; i++) {
        expect(await inside()).toBe(true)
        await page.keyboard.press('Tab')
      }
    })

    test('is needed to register', async ({ page }) => {
      const api = await stubApi(page, signedOut)
      await page.goto('/?showLogin=true')
      const dialog = page.getByRole('dialog')
      await dialog.getByPlaceholder('Email address').fill('new@example.com')
      await dialog.getByRole('button', { name: 'Continue' }).click()
      await dialog.getByPlaceholder('Display name').fill('Newbie')
      await dialog.getByPlaceholder('Password').fill('Str0ng!pass')

      await expect(dialog.getByRole('checkbox')).not.toBeChecked()
      await readPolicy(page, dialog)
      await dialog.getByRole('button', { name: 'Create account' }).click()
      await expect(dialog.getByRole('alert')).toContainText('please tick the box')
      expect(api.posted('/auth/register')).toEqual([])
      await shot(page, `register-unticked-${size}`)

      await dialog.getByRole('checkbox').check()
      await shot(page, `register-${size}`)
      await dialog.getByRole('button', { name: 'Create account' }).click()
      await expect.poll(() => api.posted('/auth/register').length).toBe(1)
      expect(api.posted('/auth/register')[0].consentVersion).toMatch(VERSION)
    })

    test('is needed to send a message from the contact form', async ({ page }) => {
      const api = await stubApi(page, signedOut)
      await page.goto('/privacy')
      await page.locator('.contact-reveal').click()
      await page.locator('.contact-gate .el-checkbox').click()
      const form = page.locator('.contact-card')
      await form.locator('input[type="email"]').fill('visitor@example.com')
      await form.locator('textarea').fill('Please tell me what you have stored about me, thanks.')

      await readPolicy(page, form.locator('.consent'))
      await form.getByRole('button', { name: 'Send message' }).click()
      await expect(form.getByRole('alert')).toContainText('please tick the box')
      expect(api.posted('/contact/message')).toEqual([])
      await form.getByRole('button', { name: 'Send message' }).scrollIntoViewIfNeeded()
      await shot(page, `contact-unticked-${size}`)

      await form.getByRole('checkbox').check()
      await shot(page, `contact-${size}`)
      await form.getByRole('button', { name: 'Send message' }).click()
      await expect(page.locator('.contact-sent')).toBeVisible()
      expect(api.posted('/contact/message')[0].consentVersion).toMatch(VERSION)
    })

    test('is asked once of an account without it, and nothing else works meanwhile', async ({
      page,
    }) => {
      const api = await stubApi(page, { ...account, consented: false })
      await page.goto('/')
      const dialog = page.getByRole('dialog', { name: 'One thing before you carry on' })
      await expect(dialog).toBeVisible()
      await page.keyboard.press('Escape')
      await page.mouse.click(4, 4)
      await expect(dialog).toBeVisible()
      await expect(dialog.getByRole('button', { name: 'Close' })).toHaveCount(0)

      await readPolicy(page, dialog)
      await dialog.getByRole('button', { name: 'Continue' }).click()
      await expect(dialog.getByRole('alert')).toContainText('please tick the box')
      expect(api.posted('/auth/consent')).toEqual([])
      await shot(page, `dialog-unticked-${size}`)

      await dialog.getByRole('checkbox').check()
      await shot(page, `dialog-${size}`)
      await dialog.getByRole('button', { name: 'Continue' }).click()
      await expect(dialog).toBeHidden()
      expect(api.posted('/auth/consent')[0].consentVersion).toMatch(VERSION)
    })
  })
}

test.describe('the consent question', () => {
  test('can be answered by signing out', async ({ page }) => {
    const api = await stubApi(page, { ...account, consented: false })
    await page.goto('/')
    await page.getByRole('button', { name: 'Sign out' }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect.poll(() => api.posted('/auth/logout').length).toBe(1)
    expect(api.posted('/auth/consent')).toEqual([])
  })

  for (const [name, session] of [
    ['an older server does not say', account],
    ['it is on record', { ...account, consented: true }],
  ] as const) {
    test(`is not asked when ${name}`, async ({ page }) => {
      await stubApi(page, session)
      await page.goto('/')
      await expect(page.locator('main')).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })
  }

  test('leaves the policy itself readable', async ({ page }) => {
    await stubApi(page, { ...account, consented: false })
    await page.goto('/privacy')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})
