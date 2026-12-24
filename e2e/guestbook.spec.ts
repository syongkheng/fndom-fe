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
  /** Says something to the phone, as the server would. */
  let tell = (_: unknown) => {}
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
        return reply({
          ...event,
          guestbookId: 5,
          maxMessagesPerGuest: 3,
        })
      }
      me = { guestbookId: 5, guest: { id: 1, ...body }, event, messages: [], messagesRemaining: 3 }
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
    tell = (message) => ws.send(JSON.stringify(message))
    ws.onMessage((data) => {
      const frame = JSON.parse(String(data))
      frames.push(frame)
      if (frame.type === 'auth') ws.send(JSON.stringify({ type: 'ready', isPaused: false }))
    })
  })
  return { sent, frames, urls, tell: (message: unknown) => tell(message) }
}

test.describe('guest phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('joins from the QR, sends a message and moves', async ({ page }) => {
    const { sent, frames, urls, tell } = await stubApi(page)
    await page.clock.install()
    await page.goto(`/g/${TOKEN}?t=3`)

    await expect(page.getByRole('heading', { name: 'Mei & Jun' })).toBeVisible()
    await expect(page.locator('.header, .tabbar, footer')).toHaveCount(0)
    await expect(page.getByText(/Table \d/)).toHaveCount(0)
    await shot(page, 'guest-join')
    await shot(page, 'guest-join-full', true)

    expect(await tooSmall(page, '.join .el-input__wrapper, .guest button.bp-btn')).toEqual([])
    const join = page.getByRole('button', { name: 'Join the party' })
    await expect(join).toBeDisabled()
    // the first screen has the avatar, the nickname and Join; the look is folded away
    await expect(page.getByText('Enter a nickname to join')).toBeInViewport()
    await expect(page.locator('.preview canvas')).toBeInViewport({ ratio: 1 })
    await expect(page.getByLabel('Your nickname')).toBeInViewport({ ratio: 1 })
    await expect(join).toBeInViewport({ ratio: 1 })
    await expect(page.getByRole('button', { name: 'Hair colour: Black' })).toBeHidden()
    await page.getByLabel('Your nickname').fill('Auntie May')
    await join.click()

    await page.getByLabel('For the screen').fill('Congratulations to you both!')
    await page.getByLabel('Secretly for the couple (optional)').fill('Love you lots')
    await shot(page, 'guest-message')
    await page.getByRole('button', { name: 'Send', exact: true }).click()
    await expect(page.getByText('Messages you can still send: 2')).toBeVisible()
    await expect(page.locator('.message-actions')).toContainText('Sent. Thank you!')
    await shot(page, 'guest-sent')

    expect(await tooSmall(page, '.el-segmented__item')).toEqual([])
    await page.getByText('Move', { exact: true }).click()
    await page.getByRole('button', { name: 'Move left' }).click()
    await page.getByRole('button', { name: 'Say hi' }).click()
    await expect(page.getByText('you are saying hi')).toBeVisible()
    // the message just sent is still up, so the wall would ignore a repeat
    await expect(page.getByRole('button', { name: /Show again in \d+s/ })).toBeDisabled()
    await page.clock.runFor(11_000)
    await page.getByRole('button', { name: 'Show my message' }).click()
    await expect(page.getByRole('button', { name: /Show again in \d+s/ })).toBeDisabled()
    await expect
      .poll(() => frames.slice(1))
      .toEqual(['left', 'say_hi', 'say_greeting'].map((action) => ({ type: 'action', action })))
    await shot(page, 'guest-controller')

    // the couple start a moment: the phone says to look up, until it is over
    const arrow = page.getByRole('button', { name: 'Move left' })
    const before = await arrow.boundingBox()
    tell({ type: 'cue', cue: 'march' })
    await expect(page.getByText('The newlyweds are walking in.')).toBeVisible()
    // nothing under a thumb moves to make room for the line
    expect(await arrow.boundingBox()).toEqual(before)
    await shot(page, 'guest-moment-march')
    tell({ type: 'cue', cue: 'toast' })
    await expect(page.getByText('Raise your glass: Yum seng!')).toBeVisible()
    expect(await arrow.boundingBox()).toEqual(before)
    await shot(page, 'guest-moment')
    await page.clock.runFor(10_000)
    await expect(page.getByText('Raise your glass: Yum seng!')).toHaveCount(0)

    const posted = sent.find((r) => r.path.endsWith(TOKEN) && r.body)
    expect(posted?.body).toEqual({ nickname: 'Auntie May', avatar: expect.any(Object) })
    // nothing that counts against the venue's shared allowance (no analytics, no sign-in check)
    expect(urls.filter((path) => !path.startsWith('/guestbook/'))).toEqual([])

    // a refresh comes back to the same avatar
    await page.reload()
    await expect(page.getByText('Auntie May')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Say hi' })).toBeVisible()
  })

  test('keeps Join on the first screen of a small phone', async ({ page }) => {
    await stubApi(page)
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto(`/g/${TOKEN}?t=3`)
    await expect(page.getByRole('button', { name: 'Join the party' })).toBeInViewport({ ratio: 1 })
    await shot(page, 'guest-join-small')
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
    await page.locator('summary', { hasText: 'Change look' }).click()
    expect(await tooSmall(page, '.join summary, .builder button')).toEqual([])
    await page.locator('input[type=file]').setInputFiles({
      name: 'me.png',
      mimeType: 'image/png',
      buffer: Buffer.from(png, 'base64'),
    })
    await expect(page.getByRole('button', { name: 'Take another selfie' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Hair colour: Black' })).toHaveAttribute(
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

  test('takes an old table link as the one way in', async ({ page }) => {
    const { sent } = await stubApi(page)
    await page.goto(`/g/${TOKEN}?t=7`)
    await expect(page.getByRole('combobox')).toHaveCount(0)
    await page.getByLabel('Your nickname').fill('May')
    await page.getByRole('button', { name: 'Join the party' }).click()
    await expect(page.getByRole('button', { name: 'Change look' })).toBeVisible()
    await expect(page.getByText(/Table \d|Entrance/)).toHaveCount(0)
    expect(sent.find((r) => r.path.endsWith(TOKEN) && r.body)?.body).not.toHaveProperty('tableNo')
    await shot(page, 'guest-old-link')
  })

  test('says when the guestbook is full', async ({ page }) => {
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
            guestbookId: 5,
            guest: { id: 2, nickname: 'Other tab', avatar },
            event,
            messages: [],
            messagesRemaining: 3,
          },
        },
      }),
    )
    await other.evaluate(() =>
      localStorage.setItem('guestbookSessions', '{"5":{"guestToken":"c","joinToken":"x"}}'),
    )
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

  test('plays moments from its own buttons and number keys', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.goto('/guestbook/wall?demo')
    await expect(page.getByRole('toolbar', { name: 'Wedding moments' })).toBeVisible()
    expect(await tooSmall(page, '.wall-cue')).toEqual([])
    const said = page.locator('.wall [aria-live]')

    await page.getByRole('button', { name: 'Cake cutting' }).click()
    await expect(said).toHaveText('Cake cutting')
    await page.keyboard.press('1')
    await expect(said).toHaveText('Grand march-in')
    await page.waitForTimeout(3000)
    await shot(page, 'wall-march')
    await page.keyboard.press('Escape')
    await expect(said).toHaveText('')
    // left alone, the bar gets out of the way of the party
    await expect(page.locator('.wall-bar')).toHaveCSS('opacity', '0', { timeout: 8000 })
    await page.mouse.move(400, 400)
    await expect(page.locator('.wall-bar')).toHaveCSS('opacity', '1')
    expect(errors).toEqual([])
  })

  for (const moment of ['rings', 'toast', 'bouquet', 'photo', 'finale']) {
    test(`plays ${moment} through without an error`, async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.goto(`/guestbook/wall?demo&show=${moment}`)
      await page.waitForTimeout(6000)
      await shot(page, `wall-${moment}`)
      expect(errors).toEqual([])
    })
  }

  test('asks for the link again without a key', async ({ page }) => {
    await page.goto('/guestbook/wall')
    await expect(page.getByRole('status')).toContainText('missing or out of date')
  })
})

/** The owner's side of the backend: one signed-in user with `count` guestbooks. */
async function stubOwner(page: Page, count: number, roles: string[] = []) {
  const posted: { path: string; body: unknown }[] = []
  const messages = [
    {
      id: 1,
      guestId: 1,
      nickname: 'Auntie May',
      publicText: 'Congratulations!',
      privateText: 'Love you lots',
      isHidden: false,
      createdAt: Date.now(),
    },
  ]
  const book = {
    ...event,
    id: 5,
    guestCount: 1,
    messageCount: 1,
    createdAt: 0,
  }
  await page.route(`${API}/**`, (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token',
    }
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (request.method() === 'POST' && pathname.startsWith('/guestbook/'))
      posted.push({ path: pathname, body: request.postDataJSON() })
    const events = '/guestbook/admin/events'
    const full = { ...book, joinToken: TOKEN, wallKey: 'c'.repeat(48) }
    const data: Record<string, unknown> = {
      '/auth/verification': { exist: true, roles, username: 'demo' },
      // one dashboard, so an admin gets every link the header can have
      '/analytics/systems': roles.length ? [{ key: 'fndom', name: 'fndom' }] : [],
      [events]:
        request.method() === 'POST'
          ? full
          : {
              guestbooks: Array.from({ length: count }, (_, i) => ({ ...book, id: 5 + i })),
              maxGuestbooks: 5,
            },
      [`${events}/5`]: full,
      [`${events}/5/guests`]: { guests: [] },
      [`${events}/5/messages`]: { messages },
      [`${events}/5/delete`]: { deleted: true },
      [`${events}/5/cue`]: { screens: 1 },
    }
    if (/\/guestbook\/admin\/events\/\d+$/.test(pathname) && !(pathname in data)) {
      return route.fulfill({ status: 404, headers, json: { data: { code: 'entity_not_found' } } })
    }
    return route.fulfill({ headers, json: { data: data[pathname] ?? [] } })
  })
  return { posted, messages }
}

const controls =
  '.guestbook-page .el-input__wrapper, .el-input-number, .el-switch, .el-segmented__item, .page-back, .guestbook-page button.bp-btn'
/** The number field's own wrapper sits inside a 44px control. */
const tall = async (page: Page) => (await tooSmall(page, controls)).filter((height) => height < 42)

test.describe('owner', () => {
  test.use({ viewport: { width: 1280, height: 900 } })

  test('creates a guestbook and shares it', async ({ page }) => {
    const { posted } = await stubOwner(page, 0)
    await page.goto('/guestbook')
    await expect(page.getByText('No guestbooks yet')).toBeVisible()
    await page.getByLabel('Title shown on the screen').fill('Mei & Jun')
    await page.getByRole('button', { name: 'Create guestbook' }).click()
    await expect(page).toHaveURL(/\/guestbook\/5$/)
    expect(posted[0].body).toEqual({ title: 'Mei & Jun', tableCount: 10 })
    await page.locator('summary', { hasText: 'Guest QR code' }).click()
    await expect(page.getByRole('img', { name: 'QR code for guests to join' })).toBeVisible()
    await expect(page.getByText(new RegExp(`/g/${TOKEN}$`))).toBeVisible()
  })

  test('lists guestbooks and greys out creating at the limit', async ({ page }) => {
    await stubOwner(page, 5)
    await page.goto('/guestbook')
    await expect(page.locator('.book')).toHaveCount(5)
    await expect(page.getByRole('button', { name: 'Create guestbook' })).toBeDisabled()
    await expect(page.getByText('the most one account can have')).toBeVisible()
    await shot(page, 'list', true)
    expect(await tall(page)).toEqual([])
    await page.setViewportSize({ width: 390, height: 844 })
    await shot(page, 'list-phone', true)
  })

  test('manages the one QR code, links and messages, then deletes', async ({ page }) => {
    const { posted } = await stubOwner(page, 1)
    await page.goto('/guestbook/5')
    await expect(page.getByText('Love you lots')).toBeVisible()
    await expect(page.getByText(/Table \d/)).toHaveCount(0)
    // running the night comes first; setting up is below, with the links folded away
    const order = await page
      .locator('.guestbook-page > section')
      .evaluateAll((els) => els.map((el) => el.classList[1]))
    expect(order).toEqual(['controls', 'moments', 'moderation', 'settings', 'links', 'danger'])
    await page.getByRole('button', { name: 'Cake cutting' }).click()
    await expect(page.getByText('Sent to 1 screen')).toBeVisible()
    expect(posted.at(-1)).toEqual({
      path: '/guestbook/admin/events/5/cue',
      body: { cue: 'cake' },
    })
    await expect(page.locator('details[open]')).toHaveCount(0)
    await expect(page.locator('details')).toHaveCount(2)
    await expect(page.getByRole('button', { name: 'Print QR code' })).toBeEnabled()
    await page.emulateMedia({ media: 'print' })
    await expect(page.locator('.gb-print img')).toHaveCount(1)
    await expect(page.locator('.gb-print img')).toBeVisible()
    await expect(page.locator('.gb-print')).toContainText('Mei & Jun')
    await shot(page, 'print-qr')
    await page.emulateMedia({ media: 'screen' })
    await shot(page, 'manage', true)
    expect(await tall(page)).toEqual([])
    for (const summary of await page.locator('summary').all()) await summary.click()
    await expect(page.getByRole('img', { name: 'QR code for guests to join' })).toBeVisible()
    await shot(page, 'manage-open', true)
    expect(await tall(page)).toEqual([])

    await page.getByRole('button', { name: 'New wall link' }).click()
    const dialog = page.getByRole('dialog')
    const confirm = dialog.getByRole('button', { name: 'Confirm' })
    await expect(confirm).toBeDisabled()
    await expect(confirm).toBeEnabled()
    await dialog.getByRole('button', { name: 'Cancel' }).click()

    await page.setViewportSize({ width: 390, height: 844 })
    await shot(page, 'manage-phone', true)
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(sideways).toBe(0)

    await page.getByRole('button', { name: 'Delete guestbook' }).click()
    await expect(dialog).toContainText('Delete “Mei & Jun”?')
    await confirm.click()
    await expect(page).toHaveURL(/\/guestbook$/)
    expect(posted.at(-1)?.path).toBe('/guestbook/admin/events/5/delete')
  })

  test('refreshes messages by itself, but not under an open question', async ({ page }) => {
    const { messages } = await stubOwner(page, 1)
    await page.clock.install()
    await page.goto('/guestbook/5')
    await expect(page.getByText('Congratulations!')).toBeVisible()

    messages.push({ ...messages[0], id: 2, publicText: 'Arrived later' })
    await page.clock.runFor(11_000)
    await expect(page.getByText('Arrived later')).toBeVisible()

    await page.getByRole('button', { name: 'Delete', exact: true }).first().click()
    messages.push({ ...messages[0], id: 3, publicText: 'Arrived during the question' })
    await page.clock.runFor(25_000)
    await expect(page.getByText('Arrived during the question')).toHaveCount(0)
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
    await page.clock.runFor(11_000)
    await expect(page.getByText('Arrived during the question')).toBeVisible()
  })

  test('takes private notes off the screen when the sign-in ends', async ({ page }) => {
    await stubOwner(page, 1)
    await page.clock.install()
    await page.goto('/guestbook/5')
    await expect(page.getByText('Love you lots')).toBeVisible()

    let asked = 0
    await page.route(`${API}/guestbook/admin/events/5/*`, (route) => {
      asked++
      return route.fulfill({
        status: 401,
        headers: {
          'access-control-allow-origin': new URL(page.url()).origin,
          'access-control-allow-credentials': 'true',
        },
        json: { status: 'token_invalid' },
      })
    })
    await page.clock.runFor(11_000)
    await expect(page.getByText('Your sign-in has ended.')).toBeVisible()
    await expect(page.getByText('Love you lots')).toHaveCount(0)
    const after = asked
    await page.clock.runFor(60_000)
    expect(asked).toBe(after)
  })

  test('puts dark text on primary buttons in the dark theme', async ({ page }) => {
    await stubOwner(page, 1)
    await page.addInitScript(() => localStorage.setItem('theme', 'dark'))
    await page.goto('/guestbook/5')
    await expect(page.locator('html')).toHaveClass(/dark/)
    const copy = page.getByRole('button', { name: 'Print QR code' })
    await expect(copy).toHaveCSS('color', 'rgb(43, 27, 20)')
    await expect(copy).toHaveCSS('background-color', 'rgb(255, 107, 74)')
    await expect(page.locator('.el-segmented__item.is-selected')).toHaveCSS(
      'color',
      'rgb(43, 27, 20)',
    )
    await shot(page, 'manage-dark', true)
    await page.setViewportSize({ width: 390, height: 844 })
    await shot(page, 'manage-dark-phone', true)
  })

  test('says so when the guestbook is not yours', async ({ page }) => {
    await stubOwner(page, 1)
    await page.goto('/guestbook/6')
    await expect(page.getByText('We could not find that guestbook.')).toBeVisible()
  })

  for (const [name, roles] of [
    ['user', []],
    ['admin', ['SYSTEM_R5']],
  ] as const) {
    test(`is in the navigation and workbench for a signed-in ${name}`, async ({ page }) => {
      await stubOwner(page, 1, [...roles])
      for (const width of [1280, 1024, 961, 820]) {
        await page.setViewportSize({ width, height: 800 })
        await page.goto('/')
        // below 961px the links are in the menu
        const link = page.locator('.primary-link', { hasText: 'Guestbook' })
        await expect(link).toBeVisible({ visible: width > 960 })
        await expect(page.locator('.tile', { hasText: 'Guestbook' })).toBeVisible()
        await shot(page, `workbench-${name}-${width}`)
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

  test('is offered to a signed-out visitor, who is asked to sign in', async ({ page }) => {
    await page.route(`${API}/**`, (route) => route.abort())
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await shot(page, 'workbench-phone', true)
    await expect(page.locator('.tabbar .tab')).toHaveCount(2)
    await page.getByRole('button', { name: 'Open menu' }).click()
    await expect(page.getByRole('dialog').getByRole('link', { name: 'Guestbook' })).toBeVisible()
    await page.waitForTimeout(500) // let the menu finish fading in
    await shot(page, 'menu-phone')
    await page.getByRole('dialog').getByRole('link', { name: 'Guestbook' }).click()
    await expect(page.getByRole('dialog').filter({ hasText: 'Login' }).last()).toBeVisible()
  })
})
