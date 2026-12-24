import type { Page } from '@playwright/test'
import { expect, test } from './fixtures'

const API = 'http://api.test.invalid'
const shots = process.env.GUESTBOOK_SHOTS

const shot = async (page: Page, name: string, fullPage = false) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage })
}

const TOKEN = 'a'.repeat(48)

/** Controls that are lower than a finger needs. */
const tooSmall = async (page: Page, selector: string) => {
  const found = await page
    .locator(selector)
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).offsetHeight))
  expect(found.length, selector).toBeGreaterThan(0)
  return found.filter((h) => h < 44)
}
const avatar = {
  hair: 'bob',
  top: 'suit',
  bottom: 'skirt',
  accessory: 'none',
  skinColor: '#f1c7a3',
  hairColor: '#1c1716',
  topColor: '#3b5ba9',
  bottomColor: '#2a2a33',
}
const event = { title: 'Mei & Jun', tableCount: 12, isOpen: true, isPaused: false }

/** A small stand-in for the guestbook backend; records what the phone sends. */
async function stubApi(page: Page) {
  const sent: { path: string; body?: unknown }[] = []
  const frames: unknown[] = []
  const urls: string[] = []
  page.on('request', (r) => {
    if (r.url().startsWith(API) && r.method() !== 'OPTIONS') urls.push(new URL(r.url()).pathname)
  })
  let me: Record<string, unknown> | null = null

  await page.route(`${API}/**`, async (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token, x-guest-token',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const body = request.postDataJSON()
    const reply = (data: unknown, status = 200) =>
      route.fulfill({ status, headers, json: { data } })

    sent.push({ path: pathname, body })
    if (pathname === `/guestbook/join/${TOKEN}`) {
      if (request.method() === 'GET') {
        return reply({ ...event, maxGuestsPerTable: 20, maxMessagesPerGuest: 3, fullTables: [] })
      }
      me = { guest: { id: 1, ...body }, event, messages: [], messagesRemaining: 3 }
      return reply({ ...me, guestToken: 'b'.repeat(48) })
    }
    if (pathname === '/guestbook/me') return reply(me)
    if (pathname === '/guestbook/me/messages') {
      const message = {
        id: 1,
        publicText: body.publicText,
        hasPrivateText: !!body.privateText,
        createdAt: Date.now(),
      }
      me = { ...me, messages: [message], messagesRemaining: 2 }
      return reply({ message, messagesRemaining: 2 })
    }
    return reply({ code: 'entity_not_found' }, 404)
  })

  await page.routeWebSocket(/guestbook\/ws\/phone/, (ws) => {
    ws.onMessage((data) => {
      const frame = JSON.parse(String(data))
      frames.push(frame)
      if (frame.type === 'auth') ws.send(JSON.stringify({ type: 'ready', isPaused: false }))
    })
  })
  return { sent, frames, urls }
}

test.describe('guest phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('joins from a table QR, sends a message and moves', async ({ page }) => {
    const { sent, frames, urls } = await stubApi(page)
    await page.goto(`/g/${TOKEN}?t=3`)

    await expect(page.getByRole('heading', { name: 'Mei & Jun' })).toBeVisible()
    await expect(page.locator('.header, .tabbar, footer')).toHaveCount(0)
    await expect(page.getByText('Table 3', { exact: true })).toBeVisible()
    await shot(page, 'guest-join')
    await shot(page, 'guest-join-full', true)

    expect(await tooSmall(page, '.join .el-input__wrapper, .guest button.bp-btn')).toEqual([])
    const join = page.getByRole('button', { name: 'Join the party' })
    await expect(join).toBeDisabled()
    await page.getByLabel('Your nickname').fill('Auntie May')
    await join.click()

    await page.getByLabel('For the screen').fill('Congratulations to you both!')
    await page.getByLabel('Secretly for the couple (optional)').fill('Love you lots')
    await shot(page, 'guest-message')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByText('Messages you can still send: 2')).toBeVisible()

    expect(await tooSmall(page, '.el-segmented__item')).toEqual([])
    await page.getByText('Move', { exact: true }).click()
    await page.getByRole('button', { name: 'Move left' }).click()
    await page.getByRole('button', { name: 'Say hi' }).click()
    await page.getByRole('button', { name: 'Say my greeting' }).click()
    await expect
      .poll(() => frames.slice(1))
      .toEqual(['left', 'say_hi', 'say_greeting'].map((action) => ({ type: 'action', action })))
    await shot(page, 'guest-controller')

    const posted = sent.find((r) => r.path.endsWith(TOKEN) && r.body)
    expect(posted?.body).toMatchObject({ nickname: 'Auntie May', tableNo: 3 })
    // nothing that counts against the venue's shared allowance (no analytics, no sign-in check)
    expect(urls.filter((path) => !path.startsWith('/guestbook/'))).toEqual([])

    // a refresh comes back to the same avatar
    await page.reload()
    await expect(page.getByText('Auntie May')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Say hi' })).toBeVisible()
  })

  test('a selfie fills in colours without being uploaded', async ({ page }) => {
    const { sent } = await stubApi(page)
    await page.goto(`/g/${TOKEN}?t=3`)
    const png = await page.evaluate(() => {
      const c = document.createElement('canvas')
      c.width = 300
      c.height = 400
      const ctx = c.getContext('2d')!
      ctx.fillStyle = '#1c1716'
      ctx.fillRect(0, 0, 300, 400)
      return c.toDataURL('image/png').split(',')[1]
    })
    await page.locator('input[type=file]').setInputFiles({
      name: 'me.png',
      mimeType: 'image/png',
      buffer: Buffer.from(png, 'base64'),
    })
    await expect(page.getByRole('button', { name: 'Take another selfie' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Hair colour 1' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(sent.filter((r) => r.body)).toEqual([])
    await shot(page, 'guest-selfie')
  })

  test('the privacy link stays off the sign-in check and analytics', async ({ page }) => {
    const { urls } = await stubApi(page)
    await page.goto('/guestbook/privacy')
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await expect(page.locator('.header')).toHaveCount(0)
    expect(urls).toEqual([])
  })

  test('tells a full guestbook apart from a full table', async ({ page }) => {
    await stubApi(page)
    await page.route(`${API}/guestbook/join/*`, (route) => {
      if (route.request().method() !== 'POST') return route.fallback()
      return route.fulfill({
        status: 400,
        headers: {
          'access-control-allow-origin': new URL(page.url()).origin,
          'access-control-allow-credentials': 'true',
        },
        json: { data: { code: 'invalid_request_guests', typeOfError: 'limit' } },
      })
    })
    await page.goto(`/g/${TOKEN}?t=3`)
    await page.getByLabel('Your nickname').fill('May')
    await page.getByRole('button', { name: 'Join the party' }).click()
    await expect(page.getByText('The guestbook is full')).toBeVisible()
    await expect(page.getByText('Table 3', { exact: true })).toBeVisible()
  })

  test('switches to the avatar another tab created', async ({ page }) => {
    await stubApi(page)
    await page.goto(`/g/${TOKEN}?t=3`)
    await page.getByLabel('Your nickname').fill('Typed here')

    const other = await page.context().newPage()
    await other.goto('/guestbook/privacy')
    await page.route(`${API}/guestbook/me`, (route) =>
      route.fulfill({
        headers: {
          'access-control-allow-origin': new URL(page.url()).origin,
          'access-control-allow-credentials': 'true',
          'access-control-allow-headers': 'x-guest-token',
        },
        json: {
          data: {
            guest: { id: 2, nickname: 'Other tab', tableNo: 3, avatar },
            event,
            messages: [],
            messagesRemaining: 3,
          },
        },
      }),
    )
    await other.evaluate(() => localStorage.setItem('guestbookGuestToken', '"c"'))
    await expect(page.getByText('Other tab')).toBeVisible()
  })

  test('says when the link is no longer valid', async ({ page }) => {
    await stubApi(page)
    await page.goto('/g/wrong')
    await expect(page.getByRole('heading', { name: 'This link no longer works' })).toBeVisible()
  })
})

test.describe('LED wall', () => {
  test.use({ viewport: { width: 1512, height: 982 } })

  for (const tables of [12, 50]) {
    test(`runs a demo with ${tables} tables and no app chrome`, async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.goto(`/guestbook/wall?demo&tables=${tables}`)
      await expect(page.getByRole('img', { name: 'Digital guestbook' })).toBeVisible()
      await expect(page.locator('.header, .tabbar, footer')).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Full screen' })).toBeVisible()
      await page.waitForTimeout(5000)
      await shot(page, `wall-${tables}`)
      expect(errors).toEqual([])
    })
  }

  test('asks for the link again without a key', async ({ page }) => {
    await page.goto('/guestbook/wall')
    await expect(page.getByRole('status')).toContainText('missing or out of date')
  })
})

test.describe('organiser', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('shows links, a QR per table and messages', async ({ page }) => {
    await page.route(`${API}/**`, (route) => {
      const { pathname } = new URL(route.request().url())
      const headers = {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type, x-csrf-token',
      }
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      const admin = '/guestbook/admin'
      const data: Record<string, unknown> = {
        '/auth/verification': { exist: true, roles: ['SYSTEM_R5'], username: 'demo' },
        [`${admin}/event`]: {
          event: {
            ...event,
            joinToken: TOKEN,
            wallKey: 'c'.repeat(48),
            guestCount: 1,
            messageCount: 1,
            createdAt: 0,
          },
        },
        [`${admin}/guests`]: { guests: [] },
        [`${admin}/messages`]: {
          messages: [
            {
              id: 1,
              guestId: 1,
              nickname: 'Auntie May',
              tableNo: 3,
              publicText: 'Congratulations!',
              privateText: 'Love you lots',
              isHidden: false,
              createdAt: Date.now(),
            },
          ],
        },
      }
      return route.fulfill({ headers, json: { data: data[pathname] ?? [] } })
    })
    await page.goto('/guestbook/admin')
    await expect(page.locator('.qr img')).toHaveCount(12)
    await expect(page.getByText('Love you lots')).toBeVisible()
    await shot(page, 'admin', true)
    const controls =
      '.settings-field > .el-input .el-input__wrapper, .el-input-number, .el-switch, .el-segmented__item, .page-back'
    expect(await tooSmall(page, controls)).toEqual([])

    await page.getByRole('button', { name: 'New wall link' }).click()
    const confirm = page.getByRole('dialog').getByRole('button', { name: 'Confirm' })
    await expect(confirm).toBeDisabled()
    await expect(confirm).toBeEnabled()

    await page.setViewportSize({ width: 390, height: 844 })
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
    await shot(page, 'admin-phone', true)
  })
})
