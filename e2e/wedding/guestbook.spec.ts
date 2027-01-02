import type { Locator, Page, Route } from '@playwright/test'
import { expect, test } from '../fixtures'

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
/** How tall the run of points answering to a control is, down its middle: what can really be hit. */
const hittable = (control: Locator) =>
  control.evaluate((el) => {
    const box = el.getBoundingClientRect()
    let best = 0
    let run = 0
    for (let y = Math.floor(box.top) - 8; y < box.bottom + 8; y++) {
      const hit = document.elementFromPoint(box.left + box.width / 2, y + 0.5)
      run = el.contains(hit) ? run + 1 : 0
      best = Math.max(best, run)
    }
    return best
  })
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

/**
 * A small stand-in for the guestbook backend; records what the phone sends. `changes` are the
 * guestbook's own settings.
 */
async function stubApi(page: Page, changes: object = {}) {
  const book = { ...event, ...changes }
  const sent: { path: string; body?: unknown }[] = []
  const frames: unknown[] = []
  const urls: string[] = []
  /** Says something to the phone, as the server would. */
  let tell = (_: unknown) => {}
  page.on('request', (r) => {
    if (r.url().startsWith(API) && r.method() !== 'OPTIONS') urls.push(new URL(r.url()).pathname)
  })
  let me: {
    guest: object
    messages: object[]
    messagesRemaining: number
    secretNotesRemaining: number
  } | null = null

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
          ...book,
          guestbookId: 5,
          maxMessagesPerGuest: 3,
        })
      }
      const joined = { guestbookId: 5, guest: { id: 1, ...body }, event: book }
      me = { ...joined, messages: [], messagesRemaining: 3, secretNotesRemaining: 3 }
      return reply({ ...me, guestToken: 'b'.repeat(48) })
    }
    if (pathname === '/guestbook/me') return reply(me)
    if (pathname === '/guestbook/me/avatar' && me) {
      me = { ...me, guest: { ...me.guest, ...body } }
      return reply(me)
    }
    if (pathname === '/guestbook/me/messages' && me) {
      const message = {
        id: me.messages.length + 1,
        publicText: body.publicText,
        hasPrivateText: !!body.privateText,
        createdAt: Date.now(),
      }
      // notes for the couple are counted apart
      const messagesRemaining = me.messagesRemaining - (body.publicText ? 1 : 0)
      const secretNotesRemaining = me.secretNotesRemaining - (body.publicText ? 0 : 1)
      const left = { messagesRemaining, secretNotesRemaining }
      me = { ...me, messages: [...me.messages, message], ...left }
      return reply({ message, ...left })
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

/** The way in: tap someone, say a name, join. */
async function enter(page: Page, name: string) {
  await page.locator('.cast button').first().click()
  await page.getByLabel('What should we call you?').fill(name)
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Join the party' }).click()
}

/** The secret note is asked for first: not this time. */
const skipNote = (page: Page) => page.getByRole('button', { name: 'Skip' }).click()

async function join(page: Page, name: string) {
  await enter(page, name)
  await skipNote(page)
}

test.describe('guest phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('joins from the QR in a few taps, sends a wish and moves', async ({ page }) => {
    const { sent, frames, urls, tell } = await stubApi(page)
    await page.clock.install()
    await page.goto(`/g/${TOKEN}?t=3`)

    await expect(page.getByRole('heading', { name: 'Mei & Jun' })).toBeVisible()
    await expect(page.locator('.header, .tabbar, footer')).toHaveCount(0)
    await expect(page.getByText(/Table \d/)).toHaveCount(0)
    await expect(page.locator('.cast button')).toHaveCount(6)
    expect(await tooSmall(page, '.guest button')).toEqual([])
    await shot(page, 'guest-who')
    await page.locator('.cast button').first().click()

    // the keyboard is up at once, and the button always answers
    const name = page.getByRole('textbox')
    await expect(name).toBeFocused()
    await expect(page.getByLabel('What should we call you?')).toBeVisible()
    expect(await tooSmall(page, '.guest button, .guest .el-input__wrapper')).toEqual([])
    const go = page.getByRole('button', { name: 'Join the party' })
    await go.click()
    await expect(page.getByRole('alert')).toContainText('We still need a name for you')
    await expect(name).toBeFocused()
    expect(sent.filter((r) => r.body)).toEqual([])
    await name.fill('Auntie May')
    // nothing is stored without their tick, and the button says so
    const consent = page.getByRole('checkbox', { name: /I agree/ })
    await expect(consent).not.toBeChecked()
    await go.click()
    await expect(page.getByRole('alert')).toContainText('please tick the box')
    expect(sent.filter((r) => r.body)).toEqual([])
    const policy = page.getByRole('link', { name: 'Privacy Policy' })
    await expect(policy).toHaveAttribute('href', '/guestbook/privacy')
    const [opened] = await Promise.all([page.context().waitForEvent('page'), policy.click()])
    await opened.close()
    await expect(consent).not.toBeChecked()
    await consent.check()
    await shot(page, 'guest-name')
    await go.click()

    // a note to the couple is asked for first, and can be left for another time
    await expect(page.getByRole('heading', { name: 'A secret note for the couple?' })).toBeFocused()
    await expect(page.getByLabel('My secret note')).toBeVisible()
    expect(await tooSmall(page, '.guest button')).toEqual([])
    await shot(page, 'guest-note')
    await skipNote(page)

    // a wish is chosen already, so one tap sends it
    await expect(page.getByRole('radio', { name: 'Congrats to you both!' })).toBeChecked()
    expect(await tooSmall(page, '.guest button, .guest .wish')).toEqual([])
    await shot(page, 'guest-wish')
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    const says = page.getByRole('status')
    await expect(says).toContainText('Your message will pop up on the big screen')
    expect(sent.at(-1)?.body).toEqual({ publicText: 'Congrats to you both!', privateText: '' })

    expect(await tooSmall(page, '.guest button')).toEqual([])
    await page.getByRole('button', { name: 'Move left' }).click()
    await page.getByRole('button', { name: 'Say hi' }).click()
    await expect(says).toContainText('I am waving on the big screen')
    // the wish just sent is still up, so the wall would ignore a repeat
    const wait = page.getByRole('button', { name: /^Again in \d+s$/ })
    await expect(wait).toBeDisabled()
    await page.clock.runFor(11_000)
    await expect(says).toContainText('Find my gold arrow')
    await page.getByRole('button', { name: 'Show my message' }).click()
    await expect(wait).toBeDisabled()
    await page.getByRole('button', { name: 'Jump' }).click()
    await expect
      .poll(() => frames.filter((f) => (f as { type: string }).type === 'action'))
      .toEqual(
        ['left', 'say_hi', 'say_greeting', 'jump'].map((action) => ({ type: 'action', action })),
      )
    await shot(page, 'guest-play')

    // the couple start a moment: the phone says to look up, until it is over
    const arrow = page.getByRole('button', { name: 'Move left' })
    const before = await arrow.boundingBox()
    tell({ type: 'cue', cue: 'march' })
    await expect(page.getByText('The newlyweds are here!')).toBeVisible()
    // nothing under a thumb moves to make room for the line
    expect(await arrow.boundingBox()).toEqual(before)
    await shot(page, 'guest-moment-march')
    // picked while they are still walking in: said once they have arrived, as the screen plays it
    tell({ type: 'cue', cue: 'toast' })
    await expect(page.getByText('The newlyweds are here!')).toBeVisible()
    await page.clock.runFor(20_000)
    await expect(page.getByText('Raise your glass: Yum seng!')).toBeVisible()
    expect(await arrow.boundingBox()).toEqual(before)
    await shot(page, 'guest-moment')
    await page.clock.runFor(10_000)
    await expect(page.getByText('Raise your glass: Yum seng!')).toHaveCount(0)

    const posted = sent.find((r) => r.path.endsWith(TOKEN) && r.body)
    expect(posted?.body).toEqual({
      nickname: 'Auntie May',
      avatar: expect.any(Object),
      consentVersion: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    })
    // nothing that counts against the venue's shared allowance (no analytics, no sign-in check)
    expect(urls.filter((path) => !path.startsWith('/guestbook/'))).toEqual([])

    // a refresh comes back to the same character
    await page.reload()
    await expect(page.getByText('Auntie May')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Say hi' })).toBeVisible()
  })

  for (const locale of ['en-US', 'zh-CN']) {
    test.describe(`in ${locale}`, () => {
      test.use({ locale })

      test('fits the six longest choices on a small screen', async ({ page }) => {
        // as long as an owner's words may be, in each language
        const wishes = [
          ['Congratulations to both!', '祝你们永远幸福快乐呀！'],
          ['Wishing you a happy life', '愿你们白头到老恩爱长久'],
          ['May your love grow daily', '新婚大喜早生贵子啦哈！'],
          ['Endless joy to you both!', '天作之合真是太般配啦！'],
          ['A lifetime of happiness!', '执子之手与子偕老祝福！'],
          ['We love you so very much', '甜甜蜜蜜和和美美一辈子'],
        ].map(([en, zh]) => ({
          icon: 'love',
          en: en!.slice(0, 24),
          zh: [...zh!].slice(0, 10).join(''),
        }))
        await stubApi(page, { wishes })
        await page.setViewportSize({ width: 320, height: 568 })
        await page.goto(`/g/${TOKEN}`)
        await page.locator('.cast button').first().click()
        await page.getByRole('textbox').fill('Grandma Lim')
        await page.getByRole('checkbox').check()
        await page.locator('button[type=submit]').click()
        await page.locator('.step-bar button[type=button]').click()
        await expect(page.getByRole('radio')).toHaveCount(8)
        for (const [width, height] of [
          [320, 568],
          [375, 553],
          [390, 664],
        ]) {
          await page.setViewportSize({ width: width!, height: height! })
          await shot(page, `guest-wish-longest-${width}x${height}-${locale}`)
          const over = await page.evaluate(() => {
            const { scrollWidth, clientWidth, scrollHeight, clientHeight } =
              document.documentElement
            return [scrollWidth - clientWidth, scrollHeight - clientHeight]
          })
          expect(over, `${width}×${height}`).toEqual([0, 0])
          const cut = await page
            .locator('.wish')
            .evaluateAll((els) =>
              els
                .filter(
                  (el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight,
                )
                .map((el) => el.textContent?.trim()),
            )
          expect(cut, `${width}×${height}`).toEqual([])
        }
      })

      // the last two are an iPhone and an iPhone SE with Safari's own bars showing
      for (const [width, height] of [
        [320, 568],
        [375, 553],
        [390, 664],
      ]) {
        test(`fits each step on one screen of ${width}×${height}`, async ({ page }) => {
          await stubApi(page)
          await page.setViewportSize({ width, height })
          await page.goto(`/g/${TOKEN}`)
          const fits = async (step: string) => {
            await shot(page, `guest-${step}-${width}x${height}-${locale}`)
            const over = await page.evaluate(() => {
              const { scrollWidth, clientWidth, scrollHeight, clientHeight } =
                document.documentElement
              return [scrollWidth - clientWidth, scrollHeight - clientHeight]
            })
            expect(over, step).toEqual([0, 0])
          }
          const next = page.locator('button[type=submit]')
          await expect(page.locator('.cast button')).toHaveCount(6)
          await fits('who')
          await page.locator('.cast button').first().click()
          await page.getByRole('textbox').fill('Grandma Lim')
          await fits('name')
          await next.click()
          await expect(page.getByRole('alert')).toBeVisible()
          await fits('name-unticked')
          await page.getByRole('checkbox').check()
          await next.click()
          await expect(page.locator('textarea')).toBeVisible()
          await fits('note')
          await page.locator('.step-bar button[type=button]').click()
          await expect(page.getByRole('radio').first()).toBeChecked()
          await fits('wish')
          await next.click()
          await expect(page.locator('.pad button').first()).toBeEnabled()
          await fits('play')
        })
      }
    })
  }

  test('keeps a long word of the owner’s whole', async ({ page }) => {
    await stubApi(page, { wishes: [{ icon: 'love', en: 'Congratulations!' }, { id: 'love' }] })
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto(`/g/${TOKEN}`)
    await page.locator('.cast button').first().click()
    await page.getByRole('textbox').fill('May')
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Join the party' }).click()
    await skipNote(page)
    const card = page.locator('.wish').first()
    for (const [width, height] of [
      [320, 568],
      [375, 553],
      [390, 664],
    ]) {
      await page.setViewportSize({ width: width!, height: height! })
      const lines = await card.evaluate((el) => {
        const text = el.querySelector('span')!.firstChild!
        const word = document.createRange()
        word.setStart(text, 0)
        word.setEnd(text, 'Congratulations'.length)
        return word.getClientRects().length
      })
      expect(lines, `${width}×${height}`).toBe(1)
    }
  })

  test('has nothing cut off in very large text', async ({ page }) => {
    const { tell } = await stubApi(page)
    await page.setViewportSize({ width: 320, height: 568 })
    await page.addInitScript(() =>
      document.addEventListener('DOMContentLoaded', () => {
        document.documentElement.style.fontSize = '200%'
      }),
    )
    await page.goto(`/g/${TOKEN}`)
    const whole = async (step: string) => {
      await shot(page, `guest-${step}-large`, true)
      const cut = await page
        .locator('.guest :is(h1, h2, p, button, .wish):not(.scene-name)')
        .evaluateAll((els) =>
          els
            .filter((el) => (el as HTMLElement).offsetHeight)
            // the font itself is a pixel or two taller than its line
            .filter(
              (el) => el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight + 4,
            )
            .map((el) => el.textContent?.trim()),
        )
      expect(cut, step).toEqual([])
      const sideways = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(sideways, step).toBe(0)
    }
    await expect(page.locator('.cast button')).toHaveCount(6)
    await whole('who')
    await page.getByRole('button', { name: 'Make my own' }).click()
    await expect(page.getByRole('button', { name: 'Surprise me' })).toBeVisible()
    await whole('look')
    await page.getByRole('button', { name: 'Done' }).click()
    await page.getByRole('textbox').fill('May')
    await whole('name')
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Join the party' }).click()
    await expect(page.getByLabel('My secret note')).toBeVisible()
    await whole('note')
    await skipNote(page)
    await expect(page.getByRole('radio').first()).toBeChecked()
    await whole('wish')
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    await expect(page.getByRole('button', { name: 'Say hi' })).toBeEnabled()
    tell({ type: 'cue', cue: 'march' })
    await expect(page.getByText('The newlyweds are here!')).toBeVisible()
    await whole('play')
  })

  test('goes back a step with the phone’s own Back button', async ({ page }) => {
    await stubApi(page)
    await page.goto(`/g/${TOKEN}`)
    const who = page.getByRole('heading', { name: 'Tap the one like you' })
    const names = () =>
      page
        .locator('.cast button')
        .evaluateAll((els) => els.map((el) => el.getAttribute('aria-label')))
    await expect(who).toBeVisible()
    const cast = await names()
    await page.locator('.cast button').first().click()
    await page.getByRole('textbox').fill('May')
    await page.goBack()
    await expect(who).toBeVisible()
    // the same people to choose from, and the name is still there
    expect(await names()).toEqual(cast)
    await page.locator('.cast button').nth(2).click()
    await expect(page.getByRole('textbox')).toHaveValue('May')
    await page.getByRole('checkbox').check()
    await page.getByRole('button', { name: 'Join the party' }).click()

    // once in, a note and a wish can wait, and Back never asks for the name again
    await skipNote(page)
    await page.getByRole('button', { name: 'Later' }).click()
    await page.getByRole('button', { name: 'Change my look' }).click()
    await expect(page.getByRole('heading', { name: 'Make me look like you!' })).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('button', { name: 'Say hi' })).toBeVisible()
  })

  test('takes a double tap for one', async ({ page }) => {
    await stubApi(page)
    await page.clock.install({ time: 0 })
    await page.goto(`/g/${TOKEN}`)
    const box = (await page.locator('.cast button').nth(1).boundingBox())!
    await page.clock.pauseAt(60_000)
    await page.mouse.click(box.x + box.width / 2, box.y + box.height - 12)
    const name = page.getByLabel('What should we call you?')
    await expect(name).toBeVisible()
    // a second tap at once, on a button of the new screen, does nothing
    const back = (await page.getByRole('button', { name: 'Choose someone else' }).boundingBox())!
    const tap = () => page.mouse.click(back.x + back.width / 2, back.y + back.height / 2)
    await tap()
    await page.clock.runFor(500)
    await expect(name).toBeVisible()
    // a moment later it is a tap like any other
    await tap()
    await expect(page.locator('.cast button')).toHaveCount(6)
  })

  test('takes a wish in their own words, or a secret for the couple alone', async ({ page }) => {
    const { sent } = await stubApi(page)
    await page.goto(`/g/${TOKEN}`)
    await join(page, 'May')
    const problem = page.getByRole('alert')
    await page.getByText('Write my own').click()
    await expect(page.getByLabel('My message')).toBeFocused()
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    await expect(problem).toHaveText('Oops, nothing is written yet.')

    // a secret is sent instead of a wish, never with one, and the button says where it goes
    await page.getByText('Secret note', { exact: true }).click()
    await expect(page.getByRole('radio', { checked: true })).toHaveCount(1)
    await expect(page.locator('.wish-preview')).toHaveText(
      'Shh! For the couple. They may show it in a replay.',
    )
    const note = page.getByLabel('My secret note')
    await expect(note).toBeFocused()
    await note.fill('x'.repeat(501))
    await expect(page.getByText('1 letter too many')).toBeVisible()
    const toCouple = page.getByRole('button', { name: 'Send to the couple' })
    await toCouple.click()
    await expect(problem).toContainText('Could you make it shorter?')
    await note.fill('Love you lots')
    await expect(problem).toHaveCount(0)
    await shot(page, 'guest-secret')
    await toCouple.click()
    await expect(page.getByRole('status')).toContainText(
      'Your secret note is saved for the couple.',
    )
    expect(sent.at(-1)?.body).toEqual({ publicText: '', privateText: 'Love you lots' })

    // there is nothing of theirs to show again yet, so a wish is still what is offered
    await page.getByRole('button', { name: 'Send a message' }).click()
    await page.getByText('Write my own').click()
    await page.getByLabel('My message').fill('Be happy always')
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    // the secret took none of those for the screen
    await expect(page.getByRole('button', { name: 'New message' })).toContainText('2 left')
    expect(sent.at(-1)?.body).toEqual({ publicText: 'Be happy always', privateText: '' })
  })

  test('asks a new guest for a secret note before anything else', async ({ page }) => {
    const { sent } = await stubApi(page)
    const messages = () => sent.filter((r) => r.path.endsWith('/messages'))
    await page.goto(`/g/${TOKEN}`)
    await enter(page, 'May')
    const toCouple = page.getByRole('button', { name: 'Send to the couple' })
    await expect(page.getByRole('radio')).toHaveCount(0)
    await toCouple.click()
    await expect(page.getByRole('alert')).toHaveText('Oops, nothing is written yet.')
    await page.getByLabel('My secret note').fill('So glad to be here')
    await toCouple.click()

    // on to the message for the screen, told that the note is kept, aloud too
    await expect(page.locator('.wish-preview')).toHaveText('Shh! Your note is saved.')
    await expect(page.getByRole('status')).toHaveText('Shh! Your note is saved.')
    expect(messages()[0]?.body).toEqual({ publicText: '', privateText: 'So glad to be here' })
    await shot(page, 'guest-note-saved')
    await page.locator('.wish', { hasText: 'Best day ever!' }).click()
    await expect(page.locator('.wish-preview')).toHaveText('Best day ever!')
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    await expect(page.getByRole('button', { name: 'New message' })).toContainText('2 left')
    expect(messages()).toHaveLength(2)

    // one who comes back is not asked again
    await page.reload()
    await expect(page.getByRole('button', { name: 'Say hi' })).toBeVisible()
  })

  test('shows the secret note alone once the screen has had their messages', async ({ page }) => {
    const { sent } = await stubApi(page)
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto(`/g/${TOKEN}`)
    await join(page, 'May')
    for (let n = 0; n < 3; n++) {
      if (n) await page.getByRole('button', { name: /New message/ }).click()
      await page.getByRole('button', { name: 'Send to the big screen' }).click()
    }
    await page.getByRole('button', { name: 'Secret note' }).click()
    await expect(page.getByText('Your messages for the screen are all sent.')).toBeVisible()
    await expect(page.getByRole('radio')).toHaveCount(0)
    const note = page.getByLabel('My secret note')
    for (const [width, height] of [
      [320, 568],
      [375, 553],
      [390, 664],
    ]) {
      await page.setViewportSize({ width: width!, height: height! })
      await expect(note).toBeInViewport({ ratio: 1 })
      const over = await page.evaluate(
        () => document.documentElement.scrollHeight - document.documentElement.clientHeight,
      )
      expect(over, `${width}×${height}`).toBe(0)
      await shot(page, `guest-note-only-${width}x${height}`)
    }
    await note.fill('One more thing')
    await page.getByRole('button', { name: 'Send to the couple' }).click()
    await expect(page.getByRole('status')).toContainText('Your secret note is saved')
    expect(sent.at(-1)?.body).toEqual({ publicText: '', privateText: 'One more thing' })
  })

  test('takes Back from the secret note to the controls, never to the name', async ({ page }) => {
    await stubApi(page)
    await page.goto(`/g/${TOKEN}`)
    await enter(page, 'May')
    await expect(page.getByLabel('My secret note')).toBeVisible()
    await page.goBack()
    await expect(page.getByRole('button', { name: 'Say hi' })).toBeVisible()
  })

  test('does not bring back a note that was skipped', async ({ page }) => {
    await stubApi(page)
    await page.goto(`/g/${TOKEN}`)
    await enter(page, 'May')
    await page.getByLabel('My secret note').fill('Never mind')
    await skipNote(page)
    await expect(page.getByRole('radio', { name: 'Congrats to you both!' })).toBeChecked()
    await page.getByText('Secret note', { exact: true }).click()
    await expect(page.getByLabel('My secret note')).toHaveValue('')
  })

  test('offers the choices of the owner, as the owner changes them', async ({ page }) => {
    const wishes = [{ id: 'sweet' }, { icon: 'hi', zh: '常回家看看' }, { icon: 'love', en: 'Yay' }]
    const { sent, tell } = await stubApi(page, { wishes })
    await page.goto(`/g/${TOKEN}`)
    await join(page, 'May')
    const cards = page.locator('.wish span')
    // one without English words is shown in Chinese
    await expect(cards).toHaveText([
      'Sweet life always!',
      '常回家看看',
      'Yay',
      'Write my own',
      'Secret note',
    ])
    await page.locator('.wish', { hasText: 'Yay' }).click()
    // a change that keeps their card leaves it chosen; one that drops it chooses again
    tell({ type: 'event_updated', ...event, wishes: [{ id: 'baby' }, { icon: 'love', en: 'Yay' }] })
    await expect(cards).toHaveCount(4)
    await expect(page.getByRole('radio', { name: 'Yay' })).toBeChecked()
    tell({ type: 'event_updated', ...event, wishes: [{ id: 'baby' }, { id: 'from-the-future' }] })
    await expect(cards).toHaveText(['Baby soon, please!', 'Write my own', 'Secret note'])
    await expect(page.getByRole('radio', { name: 'Baby soon, please!' })).toBeChecked()
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    await expect(page.getByRole('button', { name: 'New message' })).toBeVisible()
    expect(sent.at(-1)?.body).toEqual({ publicText: 'Baby soon, please!', privateText: '' })
    // the standard six again
    tell({ type: 'event_updated', ...event, wishes: null })
    await page.getByRole('button', { name: 'New message' }).click()
    await expect(cards).toHaveCount(8)
  })

  test('keeps what they have begun to write until it is sent', async ({ page }) => {
    await stubApi(page)
    await page.goto(`/g/${TOKEN}`)
    await join(page, 'May')
    const wish = page.getByLabel('My message')
    await page.getByText('Write my own').click()
    await wish.fill('To be continued')
    await page.getByRole('button', { name: 'Later' }).click()
    await page.getByRole('button', { name: 'Send a message' }).click()
    await expect(wish).toHaveValue('To be continued')
    // whatever else is chosen, and by the phone's own Back button too
    await page.locator('.wish', { hasText: 'Best day ever!' }).click()
    await expect(wish).toHaveCount(0)
    await page.goBack()
    await page.getByRole('button', { name: 'Send a message' }).click()
    await expect(wish).toHaveValue('To be continued')
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    await page.getByRole('button', { name: 'New message' }).click()
    await expect(page.getByRole('radio').first()).toBeChecked()
    await page.getByText('Write my own').click()
    await expect(wish).toHaveValue('')
  })

  test('says that it is working while the network is slow', async ({ page }) => {
    const { sent } = await stubApi(page)
    const waiting: (() => void)[] = []
    await page.route(`${API}/**`, async (route) => {
      if (route.request().method() === 'POST') await new Promise<void>((ok) => waiting.push(ok))
      return route.fallback()
    })
    const arrive = async () => {
      await expect.poll(() => waiting.length).toBe(1)
      waiting.pop()!()
    }
    await page.goto(`/g/${TOKEN}`)
    await enter(page, 'May')
    await expect(page.getByRole('alert')).toContainText('I am on my way')
    await arrive()
    await skipNote(page)
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    const busy = page.getByRole('button', { name: 'Sending…' })
    // however often it is tapped meanwhile, one wish is sent
    await busy.click()
    await busy.click()
    await arrive()
    await expect(page.getByRole('button', { name: 'Say hi' })).toBeVisible()
    expect(sent.filter((r) => r.path.endsWith('/messages'))).toHaveLength(1)
  })

  test('sends a message once, wherever they have got to when the answer comes', async ({
    page,
  }) => {
    const { sent } = await stubApi(page)
    /** What to do with the next message, once it is time. */
    let answer: ((how: 'fallback' | 'abort') => void) | undefined
    await page.route(`${API}/guestbook/me/messages`, async (route) => {
      if (route.request().method() !== 'POST') return route.fallback()
      const how = await new Promise<'fallback' | 'abort'>((resolve) => (answer = resolve))
      answer = undefined
      return route[how]()
    })
    const settle = async (how: 'fallback' | 'abort') => {
      await expect.poll(() => !!answer).toBe(true)
      answer!(how)
    }
    const messages = () => sent.filter((r) => r.path.endsWith('/messages')).length
    const says = page.getByRole('status')
    await page.goto(`/g/${TOKEN}`)
    await join(page, 'May')

    // they leave while it is on its way, and hear about it where they are
    await page.getByText('Secret note', { exact: true }).click()
    await page.getByLabel('My secret note').fill('Love you lots')
    await page.getByRole('button', { name: 'Send to the couple' }).click()
    await page.getByRole('button', { name: 'Later' }).click()
    await expect(says).toContainText('Walk me around!')
    await settle('fallback')
    await expect(says).toContainText('Your secret note is saved for the couple.')

    // or come back before it has got there: they cannot send it again, and are taken on when it has
    await page.getByRole('button', { name: 'Send a message' }).click()
    await expect(page.getByLabel('My secret note')).toHaveCount(0)
    await page.getByText('Write my own').click()
    await page.getByLabel('My message').fill('Be happy')
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    await page.goBack()
    await page.getByRole('button', { name: 'Send a message' }).click()
    await expect(page.getByLabel('My message')).toHaveValue('Be happy')
    await page.getByRole('button', { name: 'Sending…' }).click()
    await settle('fallback')
    await expect(says).toContainText('Your message will pop up on the big screen')
    expect(messages()).toBe(2)

    // and if it never gets there, they are told, and nothing they wrote is lost
    await page.getByRole('button', { name: 'New message' }).click()
    await page.getByText('Write my own').click()
    await expect(page.getByLabel('My message')).toHaveValue('')
    await page.getByLabel('My message').fill('Come and visit us')
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    await page.getByRole('button', { name: 'Later' }).click()
    await settle('abort')
    await expect(says).toContainText('That was not sent.')
    await page.getByRole('button', { name: 'New message' }).click()
    await expect(page.getByLabel('My message')).toHaveValue('Come and visit us')
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    await settle('abort')
    await expect(page.getByRole('alert')).toHaveText('That was not sent. Please try again.')
  })

  test('stays on the page if the answer comes just as they leave the form', async ({ page }) => {
    await stubApi(page)
    // a phone that takes its time to go back
    await page.addInitScript(() => {
      const go = history.go.bind(history)
      history.go = (by) => void setTimeout(() => go(by), 600)
    })
    let answer = () => {}
    await page.route(`${API}/guestbook/me/messages`, async (route) => {
      if (route.request().method() === 'POST') await new Promise<void>((ok) => (answer = ok))
      return route.fallback()
    })
    await page.goto(`/g/${TOKEN}`)
    await join(page, 'May')
    const request = page.waitForRequest((r) => r.url().endsWith('/me/messages'))
    await page.getByRole('button', { name: 'Send to the big screen' }).click()
    await request
    await page.getByRole('button', { name: 'Later' }).click()
    const answered = page.waitForResponse((r) => r.url().endsWith('/me/messages'))
    answer()
    await answered
    await expect(page.getByRole('status')).toContainText('Your message will pop up')
    // long enough for a second step back
    await page.waitForTimeout(900)
    await expect(page).toHaveURL(`/g/${TOKEN}`)
    await expect(page.getByRole('button', { name: 'New message' })).toBeVisible()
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
    await page.getByRole('button', { name: 'Make my own' }).click()
    await page.locator('input[type=file]').setInputFiles({
      name: 'me.png',
      mimeType: 'image/png',
      buffer: Buffer.from(png, 'base64'),
    })
    await expect(page.getByRole('button', { name: 'Take another selfie' })).toBeVisible()
    await page.getByRole('button', { name: 'Hair', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Hair colour: Black' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(await tooSmall(page, '.guest button')).toEqual([])
    await shot(page, 'guest-selfie')
    // the look goes on to the next step; the photo has gone nowhere
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(page.getByLabel('What should we call you?')).toBeVisible()
    expect(sent.filter((r) => r.body)).toEqual([])
  })

  test('changes their look later', async ({ page }) => {
    const { sent } = await stubApi(page)
    await page.goto(`/g/${TOKEN}`)
    await join(page, 'May')
    await page.getByRole('button', { name: 'Later' }).click()
    await page.getByRole('button', { name: 'Change my look' }).click()
    await page.getByRole('button', { name: 'Extras' }).click()
    await page.getByRole('button', { name: 'Cap' }).click()
    await expect(page.getByRole('button', { name: 'Cap' })).toHaveAttribute('aria-pressed', 'true')
    await shot(page, 'guest-look')
    await page.getByRole('button', { name: 'Done' }).click()
    await expect(page.getByRole('button', { name: 'Say hi' })).toBeVisible()
    expect(sent.at(-1)).toMatchObject({
      path: '/guestbook/me/avatar',
      body: { avatar: { accessory: 'cap' } },
    })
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
    await join(page, 'May')
    await expect(page.getByRole('radio').first()).toBeChecked()
    await expect(page.getByText(/Table \d|Entrance/)).toHaveCount(0)
    expect(sent.find((r) => r.path.endsWith(TOKEN) && r.body)?.body).not.toHaveProperty('tableNo')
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
    await enter(page, 'May')
    await expect(page.getByRole('alert')).toContainText('The guestbook is full')
  })

  test('switches to the avatar another tab created', async ({ page }) => {
    await stubApi(page)
    await page.goto(`/g/${TOKEN}?t=3`)
    await page.locator('.cast button').first().click()
    await page.getByRole('textbox').fill('Typed here')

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

  test.describe('set to Chinese', () => {
    test.use({ locale: 'zh-CN' })

    test('is greeted in Chinese, and can change to English', async ({ page }) => {
      await stubApi(page)
      await page.goto(`/g/${TOKEN}`)
      await expect(page.getByRole('heading', { name: '点一个最像您的' })).toBeVisible()
      await shot(page, 'guest-who-zh')
      await page.getByRole('button', { name: 'English' }).click()
      await expect(page.getByRole('heading', { name: 'Tap the one like you' })).toBeVisible()
    })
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

    await page.keyboard.press('1')
    await expect(said).toHaveText('Grand march-in')
    await page.waitForTimeout(3000)
    await shot(page, 'wall-march')
    await page.keyboard.press('Escape')
    await page.mouse.move(500, 500)
    await page.getByRole('button', { name: 'Cake cutting' }).click()
    await expect(said).toHaveText('Cake cutting')
    await page.keyboard.press('Escape')
    await expect(said).toHaveText('')
    // left alone, the bar gets out of the way of the party
    await expect(page.locator('.wall-bar')).toHaveCSS('opacity', '0', { timeout: 8000 })
    await page.mouse.move(400, 400)
    await expect(page.locator('.wall-bar')).toHaveCSS('opacity', '1')
    expect(errors).toEqual([])
  })

  test('keeps the couple off the stage until the march-in, and after a reset', async ({ page }) => {
    await page.goto('/guestbook/wall?demo')
    const said = page.locator('.wall [aria-live]')
    const cake = page.getByRole('button', { name: 'Cake cutting' })
    const why = page.getByText('The couple are not on stage.')
    await expect(cake).toHaveAttribute('aria-disabled', 'true')
    await expect(why).toBeVisible()
    await shot(page, 'wall-waiting')

    // neither the button nor its key plays it; a key that does nothing brings the bar up to say why
    await cake.click({ force: true })
    await expect(said).toHaveText('')
    await expect(page.locator('.wall-bar')).toHaveCSS('opacity', '0', { timeout: 8000 })
    await page.keyboard.press('g')
    await expect(page.locator('.wall-bar')).toHaveCSS('opacity', '1')
    await expect(said).toHaveText('')

    await page.getByRole('button', { name: 'Grand march-in' }).click()
    await expect(said).toHaveText('Grand march-in')
    await page.mouse.move(500, 500)
    await expect(cake).not.toHaveAttribute('aria-disabled')
    await expect(why).toHaveCount(0)

    await page.getByRole('button', { name: 'Reset the stage' }).click()
    await expect(said).toHaveText('')
    await page.mouse.move(400, 500)
    await expect(cake).toHaveAttribute('aria-disabled', 'true')
    expect(await tooSmall(page, '.wall-cue')).toEqual([])
  })

  test('sees everyone out and then the couple, and leaves the thanks up', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.clock.install()
    await page.goto('/guestbook/wall?demo')
    await expect(page.getByRole('toolbar', { name: 'Wedding moments' })).toBeVisible()
    const said = page.locator('.wall [aria-live]')
    await page.keyboard.press('1')
    await expect(said).toHaveText('Grand march-in')
    // the screen draws once its fonts are in: time is run on until the march-in is over
    await expect(async () => {
      await page.clock.runFor(4000)
      await expect(said).toHaveText('', { timeout: 100 })
    }).toPass()
    await page.keyboard.press('g')
    await expect(said).toHaveText('Farewell')
    await page.clock.runFor(10_000)
    await shot(page, 'wall-farewell')
    await page.clock.runFor(18_000)
    await shot(page, 'wall-farewell-couple')
    await page.clock.runFor(10_000)
    await expect(said).toHaveText('')
    await shot(page, 'wall-farewell-end')
    // the stage is empty again, and takes a march-in without a reset first
    await page.mouse.move(400, 500)
    await expect(page.getByRole('button', { name: 'First dance' })).toHaveAttribute(
      'aria-disabled',
      'true',
    )
    expect(errors).toEqual([])
  })

  for (const moment of ['rings', 'toast', 'cake', 'bouquet', 'photo', 'finale', 'farewell']) {
    test(`plays ${moment} through without an error`, async ({ page }) => {
      const errors: string[] = []
      page.on('pageerror', (e) => errors.push(e.message))
      await page.goto(`/guestbook/wall?demo&show=${moment}`)
      await page.waitForTimeout(6000)
      await shot(page, `wall-${moment}`)
      expect(errors).toEqual([])
    })
  }

  test('tells the server what it plays', async ({ page }) => {
    const heard: { type: string }[] = []
    await page.routeWebSocket(/guestbook\/ws\/wall/, (ws) => {
      ws.onMessage((data) => {
        const frame = JSON.parse(String(data))
        heard.push(frame)
        if (frame.type !== 'auth') return
        // opened after the march-in, so the couple are there for the rest
        const recent = [{ cue: 'march', ago: 0 }]
        const snapshot = { ...event, guests: [], messages: [], recent }
        ws.send(JSON.stringify({ type: 'snapshot', ...snapshot }))
        ws.send(JSON.stringify({ type: 'cue', cue: 'kiss' }))
      })
    })
    await page.goto('/guestbook/wall#key')
    await expect.poll(() => heard.filter((f) => f.type === 'played').length).toBe(1)
    await page.keyboard.press('5')
    await page.keyboard.press('Escape')
    await expect
      .poll(() => heard.filter((f) => f.type === 'played'))
      .toMatchObject([{ cue: 'kiss' }, { cue: 'cake' }, { cue: 'stop' }])
  })

  test('asks for the link again without a key', async ({ page }) => {
    await page.goto('/guestbook/wall')
    await expect(page.getByRole('status')).toContainText('missing or out of date')
  })
})

/** The owner's side of the backend: one signed-in user with `count` guestbooks, each with `more`. */
async function stubOwner(page: Page, count: number, roles: string[] = [], more: object = {}) {
  const posted: { path: string; body: unknown }[] = []
  const messages = [
    {
      id: 1,
      guestId: 1,
      nickname: 'Auntie May',
      publicText: 'Congratulations!',
      privateText: 'Love you lots',
      hasPrivateText: true,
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
    isCreator: true,
    isCouple: true,
    coupleEmail: 'couple@example.com',
    canChangeCoupleEmail: true,
    hasHadSecretNote: true,
    ...more,
  }
  await page.route(`${API}/**`, (route) => {
    const request = route.request()
    const { pathname } = new URL(request.url())
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token, x-guestbook-unlock',
    }
    const unlocked = request.headers()['x-guestbook-unlock'] === 'proof'
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    if (request.method() === 'POST' && pathname.startsWith('/guestbook/'))
      posted.push({ path: pathname, body: request.postDataJSON() })
    const events = '/guestbook/admin/events'
    // what is saved stays saved
    if (request.method() === 'POST' && pathname === `${events}/5`)
      Object.assign(book, request.postDataJSON())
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
      [`${events}/5/messages`]: {
        messages: messages.map((m) => ({ ...m, privateText: unlocked ? m.privateText : null })),
        notesUnlocked: unlocked,
      },
      [`${events}/5/notes/code`]: { sent: true, resendInSeconds: 60 },
      [`${events}/5/notes/unlock`]: { token: 'proof', expiresInSeconds: 1800 },
      [`${events}/5/delete`]: { deleted: true },
      [`${events}/5/cue`]: { screens: 1 },
      [`${events}/5/replay`]: {
        title: event.title,
        tableCount: event.tableCount,
        guests: [],
        messages: [],
        moments: [],
        isCouple: book.isCouple,
      },
    }
    if (pathname === `${events}/5/extras`) {
      data[pathname] = { ...full, extraCount: request.postDataJSON().avatars.length }
    }
    if (/\/guestbook\/admin\/events\/\d+$/.test(pathname) && !(pathname in data)) {
      return route.fulfill({ status: 404, headers, json: { data: { code: 'entity_not_found' } } })
    }
    return route.fulfill({ headers, json: { data: data[pathname] ?? [] } })
  })
  return { posted, messages }
}

/** The couple's way past the code dialog: asked for, then typed in, which sends it. */
async function enterCode(page: Page) {
  const dialog = page.getByRole('dialog', { name: 'Open the secret notes' })
  await dialog.getByRole('button', { name: 'Email me a code' }).click()
  await expect(dialog.locator('input').first()).toBeFocused()
  await page.keyboard.type('123456')
  await expect(dialog).toHaveCount(0)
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
    const create = page.getByRole('button', { name: 'Create guestbook' })
    // nothing is sent without the couple's email and a ticked consent
    await create.click()
    await expect(page.getByText('Please enter a valid email for the couple.')).toBeVisible()
    await expect(page.getByText('please tick the box')).toBeVisible()
    expect(posted).toEqual([])
    await page.getByRole('textbox', { name: 'Couple’s email' }).fill('couple@example.com')
    const consent = page.getByRole('checkbox', { name: /I agree that Awense stores/ })
    await expect(consent).not.toBeChecked()
    await consent.check()
    await shot(page, 'create', true)
    await page.setViewportSize({ width: 320, height: 568 })
    await shot(page, 'create-320', true)
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ),
    ).toBe(0)
    await page.setViewportSize({ width: 1280, height: 900 })
    await create.click()
    await expect(page).toHaveURL(/\/guestbook\/5$/)
    expect(posted[0].body).toEqual({
      title: 'Mei & Jun',
      tableCount: 10,
      consentVersion: expect.any(String),
      isCouple: false,
      coupleEmail: 'couple@example.com',
    })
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

  test('adds extra characters for atmosphere, and takes them away again', async ({ page }) => {
    const { posted } = await stubOwner(page, 1, [], { extraCount: 3 })
    await page.goto('/guestbook/5')
    const count = page.getByRole('spinbutton', { name: 'How many' })
    const update = page.getByRole('button', { name: 'Update the screen' })
    await expect(count).toHaveValue('3')
    for (const wanted of [12, 0]) {
      await count.fill(`${wanted}`)
      await update.click()
      await expect.poll(() => posted.length).toBe(wanted ? 1 : 2)
      expect(posted.at(-1)?.path).toBe('/guestbook/admin/events/5/extras')
      expect((posted.at(-1)?.body as { avatars: unknown[] }).avatars).toHaveLength(wanted)
      await expect(update).toBeEnabled()
    }
    // no more than the server takes
    await count.fill('99')
    await count.blur()
    await expect(count).toHaveValue('40')

    await page.setViewportSize({ width: 320, height: 568 })
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(sideways).toBe(0)
    expect(await tall(page)).toEqual([])
  })

  test('covers the secret notes until one is asked for', async ({ page }) => {
    await stubOwner(page, 1, [], { wishes: null, extraCount: 0 })
    await page.goto('/guestbook/5')
    await expect(page.getByText('Congratulations!')).toBeVisible()
    const secret = page.getByText('Love you lots')
    await expect(secret).toHaveCount(0)
    // the replay is above the messages, so that going there and back shows none of them
    const order = await page
      .locator('.guestbook-page > section')
      .evaluateAll((els) => els.map((el) => el.classList[1]))
    expect(order.indexOf('replay')).toBeGreaterThan(-1)
    expect(order.indexOf('replay')).toBeLessThan(order.indexOf('moderation'))
    await shot(page, 'manage-top')

    const read = page.getByRole('button', { name: 'Read note' })
    await expect(read).toHaveAttribute('aria-expanded', 'false')
    await read.click()
    // a code first
    await expect(secret).toHaveCount(0)
    await enterCode(page)
    await expect(secret).toBeVisible()
    await page.getByRole('button', { name: 'Close note' }).click()
    await expect(secret).toHaveCount(0)
    await read.click()

    await page.getByRole('link', { name: 'Replay the day' }).click()
    await page.getByRole('link', { name: 'Back to the guestbook' }).click()
    await expect(page.getByText('Congratulations!')).toBeVisible()
    await expect(secret).toHaveCount(0)

    await read.click()
    await expect(secret).toBeVisible()
    await page.getByRole('button', { name: 'Lock secret notes now' }).click()
    await expect(secret).toHaveCount(0)

    await page.setViewportSize({ width: 320, height: 568 })
    await read.click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Email me a code' }).click()
    const cells = page.getByRole('dialog').locator('.otp-cell')
    await expect(cells).toHaveCount(6)
    // once the dialog has finished growing in
    await expect
      .poll(async () =>
        Math.min(
          ...(await cells.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))),
        ),
      )
      .toBeGreaterThanOrEqual(44)
    const spills = await cells.evaluateAll((els) => {
      const body = els[0]!.closest('.el-dialog')!
      return [
        body.scrollWidth - body.clientWidth,
        document.documentElement.scrollWidth - document.documentElement.clientWidth,
      ]
    })
    expect(spills).toEqual([0, 0])
    await shot(page, 'unlock-320x568')
    await page.keyboard.press('Escape')
    await page.locator('section.replay').evaluate((el) => el.scrollIntoView())
    await shot(page, 'manage-notes-320x568')
  })

  test('offers no way into the secret notes to anyone but the couple', async ({ page }) => {
    await stubOwner(page, 1, [], {
      wishes: null,
      isCouple: false,
      isCreator: true,
      coupleEmail: 'c****@example.com',
      canChangeCoupleEmail: false,
    })
    await page.goto('/guestbook/5')
    await expect(page.getByText('Only the couple can open it here.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Read note' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Change the couple’s email' })).toBeDisabled()
    await shot(page, 'manage-helper', true)
    await page.goto('/guestbook/5/replay')
    await expect(page.getByRole('button', { name: 'Secret notes' })).toHaveCount(0)
  })

  test('warns a couple who did not create it that a new email shuts them out', async ({ page }) => {
    await stubOwner(page, 1, [], { isCreator: false })
    await page.goto('/guestbook/5')
    await page.getByRole('button', { name: 'Change the couple’s email' }).click()
    // a note has arrived, so they prove themselves first
    await enterCode(page)
    await page.getByRole('textbox', { name: 'New email for the couple' }).fill('new@example.com')
    await page.locator('section.couple').getByRole('button', { name: 'Save' }).click()
    await expect(page.getByRole('dialog')).toContainText('You will lose access to this guestbook.')
  })

  test('lets only the creator delete the guestbook', async ({ page }) => {
    await stubOwner(page, 1, [], { isCreator: false })
    await page.goto('/guestbook/5')
    await expect(page.getByRole('button', { name: 'Delete guestbook' })).toBeDisabled()
    await expect(page.getByText('Only the person who created')).toBeVisible()
  })

  test('lets the couple delete it once the server says they may', async ({ page }) => {
    await stubOwner(page, 1, [], { isCreator: false, canDelete: true })
    await page.goto('/guestbook/5')
    await expect(page.getByRole('button', { name: 'Delete guestbook' })).toBeEnabled()
    await expect(page.getByText('Only the person who created')).toHaveCount(0)
  })

  test('says nothing of extras or choices where the server has none', async ({ page }) => {
    await stubOwner(page, 1)
    await page.goto('/guestbook/5')
    await expect(page.getByText('Congratulations!')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Update the screen' })).toHaveCount(0)
    await expect(page.locator('summary', { hasText: 'Message choices' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Replay the day' })).toHaveCount(0)
  })

  test('plays the day back on the screen, from the manage page', async ({ page }) => {
    await stubOwner(page, 1, [], { wishes: null })
    const time = (day: number, second: number) => new Date(2027, 5, day, 18, 0, second).getTime()
    const guests = [1, 2, 3, 4].map((id) => ({ id, nickname: `Guest ${id}`, avatar }))
    let fetched = 0
    let offline = false
    await page.route(`${API}/guestbook/admin/events/5/replay`, (route) => {
      fetched++
      if (offline) return route.abort()
      return route.fulfill({
        headers: {
          'access-control-allow-origin': new URL(page.url()).origin,
          'access-control-allow-credentials': 'true',
        },
        json: {
          data: {
            title: 'Mei & Jun',
            tableCount: 6,
            guests: guests.map((g) => ({ ...g, createdAt: time(g.id > 3 ? 13 : 12, g.id) })),
            messages: [{ id: 1, guestId: 1, publicText: 'Be happy', createdAt: time(12, 9) }],
            moments: [{ cue: 'cake', catcherId: null, createdAt: time(12, 12) }],
          },
        },
      })
    })
    await page.goto('/guestbook/5')
    await page.getByRole('link', { name: 'Replay the day' }).click()
    await expect(page).toHaveURL(/\/guestbook\/5\/replay$/)
    await expect(page.getByRole('toolbar', { name: 'Replay controls' })).toBeVisible()
    await expect(page.locator('.header, .tabbar, footer')).toHaveCount(0)
    /** The bar leaves by itself: a move of the mouse brings it back. */
    const press = async (name: string) => {
      await page.mouse.move(200, 100 + Math.random() * 100)
      await page.getByRole('button', { name, exact: true }).click()
    }
    const progress = page.getByRole('slider', { name: 'How far through the day' })
    const passed = async () => Number(await progress.inputValue())
    await expect.poll(passed).toBeGreaterThan(500)
    await press('Pause')
    const held = await passed()
    await page.keyboard.press('1')
    await page.waitForTimeout(300)
    expect(await passed()).toBe(held)
    await expect(page.locator('.wall [aria-live]')).toHaveText('')

    // the busier day was chosen, and the other is there to choose
    const day = page.getByRole('combobox', { name: 'Day' })
    await expect(day.locator('option')).toHaveCount(2)
    await press('4×')
    await press('Play')
    await expect(page.locator('.wall [aria-live]')).toHaveText('Cake cutting', { timeout: 10_000 })
    // from the start, with what the guestbook holds by now
    expect(fetched).toBe(1)
    await press('Start again')
    await expect.poll(() => fetched).toBe(2)
    await expect.poll(passed).toBeLessThan(held + 1000)
    await page.mouse.move(300, 200)
    await day.selectOption({ index: 1 })
    await expect.poll(passed).toBeGreaterThan(200)
    // with no network, what was fetched before starts over instead of giving way to an error
    offline = true
    await press('Pause')
    const before = fetched
    await press('Start again')
    await expect.poll(() => fetched).toBeGreaterThan(before)
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible()
    await expect(page.getByText('We could not load the replay.')).toHaveCount(0)
    await shot(page, 'replay-controls')
    await page.mouse.move(300, 250)
    await page.getByRole('link', { name: 'Back to the guestbook' }).click()
    await expect(page).toHaveURL(/\/guestbook\/5$/)
  })

  /** A replay of a short day with secret notes: how often they were asked for, and how that goes. */
  async function stubNotes(page: Page, more: { text: string }[] = []) {
    await stubOwner(page, 1, [], { wishes: null })
    const time = (minute: number, second = 0) => new Date(2027, 5, 12, 18, minute, second).getTime()
    const note = (id: number, text: string, createdAt = time(0)) => ({
      id,
      guestId: 1,
      nickname: 'Auntie May',
      text,
      createdAt,
    })
    const stub = {
      asked: 0,
      answer: 'notes' as 'notes' | 'nothing' | 'signedOut',
      /** While set, the day is not sent until it resolves. */
      wait: null as Promise<void> | null,
      /** How a request for the day is answered when its turn comes. */
      day: 'sent' as 'sent' | 'signedOut' | 'gone' | 'busy' | 'nothing',
      /** While set, each request for the day waits here to be let go, in the order they came. */
      held: null as (() => void)[] | null,
      twoDays: false,
      notes: [
        note(1, 'Written before anyone came in'),
        ...more.map(({ text }, i) => note(10 + i, text)),
        note(2, 'Written long after the last of it', time(30)),
      ],
    }
    const headers = () => ({
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
    })
    const dayBefore = new Date(2027, 5, 11, 18).getTime()
    await page.route(`${API}/guestbook/admin/events/5/replay`, async (route) => {
      await stub.wait
      if (stub.held) await new Promise<void>((go) => stub.held!.push(go))
      if (stub.day === 'nothing') return route.abort()
      if (stub.day !== 'sent') {
        const status = { signedOut: 401, gone: 404, busy: 503 }[stub.day]
        const json = stub.day === 'signedOut' ? { status: 'token_invalid' } : {}
        return route.fulfill({ status, headers: headers(), json })
      }
      const guests = [{ id: 1, nickname: 'Auntie May', avatar, createdAt: time(0, 1) }]
      if (stub.twoDays) guests.push({ id: 2, nickname: 'Early Ben', avatar, createdAt: dayBefore })
      return route.fulfill({
        headers: headers(),
        json: {
          data: {
            title: 'Mei & Jun',
            isCouple: true,
            tableCount: 6,
            guests,
            // the day of the notes is the busier of the two, and the one chosen
            messages: [{ id: 1, guestId: 1, publicText: 'Be happy', createdAt: time(0, 9) }],
            moments: [],
          },
        },
      })
    })
    await page.route(`${API}/guestbook/admin/events/5/replay/notes`, (route) => {
      stub.asked++
      if (stub.answer === 'nothing') return route.abort()
      if (stub.answer === 'signedOut') {
        return route.fulfill({ status: 401, headers: headers(), json: { status: 'token_invalid' } })
      }
      return route.fulfill({ headers: headers(), json: { data: { notes: stub.notes } } })
    })
    return stub
  }

  /** The bar leaves by itself: a move of the mouse over the picture brings it back. */
  const barButton = async (page: Page, name: string) => {
    await page.mouse.move(20, 20)
    await page.mouse.move(30, 30)
    await page.getByRole('button', { name, exact: true }).click()
  }
  const toggle = (page: Page) => page.getByRole('button', { name: 'Secret notes' })
  const notesList = (page: Page) => page.getByRole('region', { name: 'Secret notes' })
  const switchOn = async (page: Page, { unlocked = false } = {}) => {
    await barButton(page, 'Secret notes')
    if (!unlocked) await enterCode(page)
    await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click()
  }

  test('shows secret notes beside a replay only once asked to, anew at every start', async ({
    page,
  }) => {
    const stub = await stubNotes(page)
    await page.goto('/guestbook/5/replay')
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('.wall-side')).toHaveCount(0)

    // not without a yes, and nothing is fetched for a no
    await barButton(page, 'Secret notes')
    await enterCode(page)
    const ask = page.getByRole('dialog')
    await expect(ask).toContainText('Anyone who can see this screen can read them.')
    await ask.getByRole('button', { name: 'Cancel' }).click()
    await expect(ask).toBeHidden()
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false')
    expect(stub.asked).toBe(0)

    await switchOn(page, { unlocked: true })
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true')
    await expect(notesList(page)).toContainText('Written before anyone came in')
    await expect(notesList(page)).toContainText('Auntie May')
    await expect(page.getByText('Written long after the last of it')).toHaveCount(0)
    // nothing of it is announced
    await expect(page.locator('.wall-side [aria-live], .wall-side [role=log]')).toHaveCount(0)
    expect(stub.asked).toBe(1)

    // the day's notes are all out once it is over
    await barButton(page, '4×')
    await expect(notesList(page)).toContainText('Written long after the last of it', {
      timeout: 20_000,
    })
    await shot(page, 'replay-notes')

    // off and on again, without the question, and fetched anew
    await barButton(page, 'Secret notes')
    await expect(page.locator('.wall-side')).toHaveCount(0)
    await barButton(page, 'Secret notes')
    await expect(notesList(page)).toContainText('Written before anyone came in')
    await expect(ask).toBeHidden()
    expect(stub.asked).toBe(2)

    // still on after starting again, with what stands now
    stub.notes = [{ ...stub.notes[0]!, text: 'What is left after one was hidden' }]
    await barButton(page, 'Start again')
    await expect(notesList(page)).toContainText('What is left after one was hidden')
    await expect(page.getByText('Written before anyone came in')).toHaveCount(0)
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'true')
    expect(stub.asked).toBe(3)

    // opened again, it is off
    await page.mouse.move(40, 40)
    await page.getByRole('link', { name: 'Back to the guestbook' }).click()
    await page.getByRole('link', { name: 'Replay the day' }).click()
    await expect(toggle(page)).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('.wall-side')).toHaveCount(0)
    expect(stub.asked).toBe(3)
  })

  test('shows no notes it could not fetch just now, and offers to try again', async ({ page }) => {
    const stub = await stubNotes(page)
    await page.goto('/guestbook/5/replay')
    await switchOn(page)
    await expect(notesList(page)).toContainText('Written before anyone came in')

    stub.answer = 'nothing'
    await barButton(page, 'Start again')
    await expect(page.getByText('We could not load the notes.')).toBeVisible()
    await expect(page.getByText('Written before anyone came in')).toHaveCount(0)
    stub.answer = 'notes'
    await page.getByRole('button', { name: 'Try again' }).click()
    await expect(notesList(page)).toContainText('Written before anyone came in')

    // none written by this time of the day, and none at all
    stub.notes = stub.notes.slice(-1)
    await barButton(page, 'Start again')
    await expect(page.locator('.wall-side')).toContainText('No secret notes to show yet.')
    stub.notes = []
    await barButton(page, 'Start again')
    await expect(page.locator('.wall-side')).toContainText('No secret notes to show on this day.')

    stub.answer = 'signedOut'
    await barButton(page, 'Start again')
    await expect(page.locator('.wall-side')).toContainText('Your sign-in has ended.')
    await expect(page.getByText('Written before anyone came in')).toHaveCount(0)
  })

  test('only makes the picture smaller for the notes, beside it or below it', async ({ page }) => {
    await stubNotes(page)
    await page.goto('/guestbook/5/replay')
    const canvas = page.locator('.wall-canvas')
    const drawn = () =>
      canvas.evaluate((el: HTMLCanvasElement) => [el.width, el.height, el.clientWidth])
    const box = async (selector: string) => (await page.locator(selector).boundingBox())!
    await expect.poll(async () => (await drawn())[2]).toBe(1280)
    const full = await drawn()

    await switchOn(page)
    await expect(notesList(page)).toBeVisible()
    expect(await drawn()).toEqual(full)
    let picture = await box('.wall-canvas')
    expect(Math.round(picture.width)).toBe(960)
    let side = await box('.wall-side')
    expect(side.x).toBeGreaterThanOrEqual(picture.x + picture.width - 1)
    await page.mouse.move(20, 20)
    let bar = await box('.wall-bar')
    expect(bar.x + bar.width).toBeLessThanOrEqual(side.x)

    // upright: the notes go below, and the bar lies on neither them nor, where there is room, the picture
    await page.setViewportSize({ width: 390, height: 844 })
    await expect.poll(async () => (await drawn())[2]).toBe(390)
    await page.mouse.move(20, 20)
    picture = await box('.wall-canvas')
    side = await box('.wall-side')
    bar = await box('.wall-bar')
    expect(side.y).toBeGreaterThanOrEqual(picture.y + picture.height - 1)
    expect(bar.y).toBeGreaterThanOrEqual(side.y + side.height)
    await shot(page, 'replay-notes-390x844')
    expect(await tooSmall(page, '.wall-bar .wall-cue')).toEqual([])
    // once the bar has gone, the notes have its room
    await expect.poll(async () => (await box('.wall-side')).height).toBeGreaterThan(side.height)
    // and the pointer, which hides with the bar over the picture, still shows over the notes
    await expect(page.locator('.wall-side')).toHaveCSS('cursor', 'auto')

    // on a small phone there is no room of its own: the bar lies over the foot of the notes, never over
    // the picture, where the couple walk in
    for (const [width, height] of [
      [320, 568],
      [667, 375],
    ] as const) {
      await page.setViewportSize({ width, height })
      await expect.poll(async () => (await drawn())[2]).toBe(width)
      await page.mouse.move(20, 20)
      picture = await box('.wall-canvas')
      side = await box('.wall-side')
      bar = await box('.wall-bar')
      expect(side.y).toBeGreaterThanOrEqual(picture.y + picture.height - 1)
      expect(bar.y).toBeGreaterThanOrEqual(picture.y + picture.height)
    }

    // a short screen with the notes beside: the picture is held to the top, leaving the bar more room
    await page.setViewportSize({ width: 844, height: 390 })
    await expect.poll(async () => (await drawn())[2]).toBe(844)
    expect((await box('.wall-canvas')).y).toBe(0)
  })

  test('costs the bar no height, and keeps every button wide enough for a finger', async ({
    page,
  }) => {
    const stub = await stubNotes(page)
    stub.twoDays = true
    await page.goto('/guestbook/5/replay')
    // the dev server's own button would lie over the middle of the bar
    await page.addStyleTag({ content: '#__vue-devtools-container__ { display: none }' })
    const bar = page.locator('.wall-bar')
    const wake = async () => {
      await page.mouse.move(20, 20)
      await page.mouse.move(30, 30)
    }
    const height = async () => {
      await wake()
      return (await bar.boundingBox())!.height
    }
    const chip = page.locator('.replay-switch')
    const line = page.locator('.wall-row.replay-progress')
    const play = page.locator('.replay-play')
    /** Every control of the bar takes a finger, and none takes another's ground. */
    const fingers = async (at: string) => {
      const controls = page.locator('.wall-bar :is(button, a, select, input)')
      for (const control of await controls.all()) {
        const name = await control.evaluate((el) => el.className || el.textContent!.trim())
        // a slow run outlasts the bar, and a faded one can't be hit
        await wake()
        expect(await hittable(control), `${name} at ${at}`).toBeGreaterThanOrEqual(44)
      }
      const crossing = await controls.evaluateAll((els) => {
        const boxes = els.map((el) => el.getBoundingClientRect())
        return boxes.flatMap((a, i) =>
          boxes
            .slice(i + 1)
            .filter(
              (b) =>
                Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5,
            )
            .map(() => els[i]!.className),
        )
      })
      expect(crossing, at).toEqual([])
    }
    /** The controls of the bar narrower or lower than a finger. */
    const narrow = () =>
      page
        .locator('.wall-bar :is(button, a, select)')
        .evaluateAll((els) =>
          (els as HTMLElement[])
            .filter((el) => el.offsetWidth < 44 || el.offsetHeight < 44)
            .map((el) => el.textContent!.trim()),
        )
    const sizes = [
      [1920, 1080],
      [1366, 768],
      [1280, 720],
      [1024, 768],
      [320, 568],
      [390, 844],
      [667, 375],
      [800, 600],
      [844, 390],
    ] as const
    for (const [width, size] of sizes) {
      await page.setViewportSize({ width, height: size })
      const withIt = await height()
      await chip.evaluate((el: HTMLElement) => (el.style.display = 'none'))
      expect(await height(), `${width}x${size}`).toBe(withIt)
      await chip.evaluate((el: HTMLElement) => (el.style.display = ''))
      // the line's row is no taller than it looks, and above the buttons
      const row = (await line.boundingBox())!
      expect(row.height, `${width}x${size}`).toBe(24)
      expect(row.y, `${width}x${size}`).toBeLessThan((await play.boundingBox())!.y)
      await fingers(`${width}x${size}`)
      expect(await narrow(), `${width}x${size}`).toEqual([])
    }

    await switchOn(page)
    // the question has faded away, and is over nothing
    await expect(page.locator('.el-overlay:visible')).toHaveCount(0)
    // to the end of the day, so that there are notes to lie beside or under the bar
    const slider = page.locator('.replay-range')
    await slider.fill((await slider.getAttribute('max'))!)
    await expect(notesList(page)).toBeVisible()
    for (const [width, size] of sizes) {
      await page.setViewportSize({ width, height: size })
      await height()
      expect((await line.boundingBox())!.height, `${width}x${size} with notes`).toBe(24)
      await fingers(`${width}x${size} with notes`)
      // where the bar has its own place below the notes, what reaches above it is clear of them
      if (size > width && size >= 700) {
        const notes = (await notesList(page).boundingBox())!
        const above = (await slider.boundingBox())!.y
        expect(notes.y + notes.height, `${width}x${size}`).toBeLessThanOrEqual(above)
      }
      expect(await narrow(), `${width}x${size}`).toEqual([])
      // and there to press, on top of whatever it lies across
      await barButton(page, '1×')
    }

    // on a small phone a tap on the notes brings the bar up, over them
    await page.setViewportSize({ width: 320, height: 568 })
    await expect(bar).toHaveCSS('opacity', '0', { timeout: 10_000 })
    await page.getByRole('heading', { name: 'Secret notes' }).click()
    await expect(bar).toHaveCSS('opacity', '1')
  })

  test('plays an earlier copy only while the day cannot be had, never one refused', async ({
    page,
  }) => {
    const stub = await stubNotes(page)
    await page.goto('/guestbook/5/replay')
    const picture = page.locator('.wall-canvas')
    const earlier = page.getByText('This is the day as last fetched')
    const failed = page.getByText('We could not load the replay.')
    await expect(picture).toBeVisible()
    for (const answer of ['nothing', 'busy'] as const) {
      stub.day = answer
      await barButton(page, 'Start again')
      await expect(earlier).toBeVisible()
      await expect(picture).toBeVisible()
    }
    stub.day = 'sent'
    await barButton(page, 'Start again')
    await expect(earlier).toHaveCount(0)

    // deleted, or signed out: what was hidden or removed since must not come back to the screen
    for (const answer of ['gone', 'signedOut'] as const) {
      stub.day = answer
      await barButton(page, 'Start again')
      await expect(failed).toBeVisible()
      await expect(picture).toHaveCount(0)
      // nor is the copy kept for a next time that goes no better
      stub.day = 'busy'
      await page.getByRole('button', { name: 'Try again' }).click()
      await expect(failed).toBeVisible()
      stub.day = 'sent'
      await page.getByRole('button', { name: 'Try again' }).click()
      await expect(picture).toBeVisible()
    }
  })

  test('takes only the newest answer for the day, however late the others', async ({ page }) => {
    const stub = await stubNotes(page)
    await page.goto('/guestbook/5/replay')
    await expect(page.locator('.wall-canvas')).toBeVisible()
    stub.held = []
    await barButton(page, 'Start again')
    await barButton(page, 'Start again')
    await expect.poll(() => stub.held!.length).toBe(2)
    await barButton(page, 'Pause')
    const paused = page.getByRole('button', { name: 'Play', exact: true })
    // the first answer is no longer wanted: nothing starts over
    stub.held[0]!()
    await page.waitForTimeout(500)
    await expect(paused).toHaveCount(1)
    // the newest is
    stub.held[1]!()
    await expect(paused).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toHaveCount(1)
  })

  test.describe('by touch', () => {
    test.use({ hasTouch: true, viewport: { width: 1280, height: 720 } })

    test('lets the tap that brings the bar back press nothing under it', async ({ page }) => {
      const stub = await stubNotes(page)
      stub.twoDays = true
      await page.goto('/guestbook/5/replay')
      await page.addStyleTag({ content: '#__vue-devtools-container__ { display: none }' })
      const bar = page.locator('.wall-bar')
      const link = page.getByRole('link', { name: 'Back to the guestbook' })
      const day = page.getByRole('combobox', { name: 'Day' })
      await expect(link).toBeVisible()
      const middle = async (control: Locator) => {
        const box = (await control.boundingBox())!
        return [box.x + box.width / 2, box.y + box.height / 2] as const
      }
      const [linkAt, dayAt] = [await middle(link), await middle(day)]
      for (const [at, held] of [
        [linkAt, link],
        [dayAt, day],
      ] as const) {
        await expect(bar).toHaveCSS('opacity', '0', { timeout: 10_000 })
        await page.touchscreen.tap(...at)
        await expect(bar).toHaveCSS('opacity', '1')
        await page.waitForTimeout(300)
        await expect(page).toHaveURL(/\/guestbook\/5\/replay$/)
        await expect(held).not.toBeFocused()
      }
      // with the bar up, a tap is meant
      await page.touchscreen.tap(...linkAt)
      await expect(page).toHaveURL(/\/guestbook\/5$/)
    })
  })

  test('takes the last notes down while the day is fetched again', async ({ page }) => {
    const stub = await stubNotes(page)
    stub.twoDays = true
    await page.goto('/guestbook/5/replay')
    await switchOn(page)
    const first = page.getByText('Written before anyone came in')
    await expect(first).toBeVisible()

    // one may have been hidden since: nothing of the last fetch stays up meanwhile
    let arrive!: () => void
    stub.wait = new Promise<void>((done) => (arrive = done))
    await barButton(page, 'Start again')
    await expect(page.getByText('Loading the notes…')).toBeVisible()
    await expect(first).toHaveCount(0)
    arrive()
    await expect(first).toBeVisible()

    stub.wait = new Promise<void>((done) => (arrive = done))
    await page.mouse.move(20, 20)
    await page.getByRole('combobox', { name: 'Day' }).selectOption({ index: 0 })
    await expect(page.getByText('Loading the notes…')).toBeVisible()
    await expect(first).toHaveCount(0)
    arrive()
    await expect(page.locator('.wall-side')).toContainText('No secret notes to show on this day.')
  })

  test.describe('with a lot to read', () => {
    test.use({ viewport: { width: 1000, height: 500 } })
    const long = Array.from({ length: 3 }, (_, i) => ({
      text: `Number ${i}. ${'May you always be happy together. '.repeat(8)}`,
    }))
    const top = (page: Page) => notesList(page).evaluate((el) => el.scrollTop)
    const start = async (page: Page) => {
      await page.clock.install()
      await stubNotes(page, long)
      await page.goto('/guestbook/5/replay')
      await barButton(page, 'Secret notes')
      await enterCode(page)
      // the question takes no yes at first
      await page.clock.runFor(600)
      await page.getByRole('dialog').getByRole('button', { name: 'Confirm' }).click()
      await expect(notesList(page)).toContainText('Number 2.')
    }

    test('drifts up at a reading pace, held by Pause or a hand, to the last one', async ({
      page,
    }) => {
      await start(page)
      await page.clock.runFor(4000)
      // 27 px a second
      expect(await top(page)).toBeGreaterThan(70)
      expect(await top(page)).toBeLessThan(140)

      await barButton(page, 'Pause')
      const paused = await top(page)
      await page.clock.runFor(4000)
      expect(await top(page)).toBe(paused)
      await barButton(page, 'Play')
      await page.clock.runFor(2000)
      expect(await top(page)).toBeGreaterThan(paused + 30)

      await notesList(page).hover()
      await page.mouse.wheel(0, -1000)
      // the browser may scroll a frame before the page hears of the wheel
      await expect.poll(() => top(page)).toBeLessThan(5)
      const back = await top(page)
      await page.clock.runFor(8000)
      expect(await top(page)).toBe(back)
      await page.clock.runFor(4000)
      expect(await top(page)).toBeGreaterThan(back + 20)

      // long after the replay is over, which also stops it "playing", the last one comes into view
      await page.clock.runFor(50_000)
      await expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveCount(1)
      const left = await notesList(page).evaluate(
        (el) => el.scrollHeight - el.clientHeight - el.scrollTop,
      )
      expect(left).toBeLessThanOrEqual(1)
      await expect(page.getByText('Written long after the last of it')).toBeInViewport()
    })

    test('steps from note to note for anyone who asks for less motion', async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await start(page)
      const seen = [await top(page)]
      for (let i = 0; i < 40; i++) {
        await page.clock.runFor(500)
        seen.push(await top(page))
      }
      const moves = seen.slice(1).filter((at, i) => at !== seen[i])
      // it moved, but stood still nearly all the time: a drift would have moved at every look
      expect(moves.length).toBeGreaterThan(0)
      expect(moves.length).toBeLessThan(12)
    })
  })

  test.describe('the replay’s line and list', () => {
    const time = (minute: number, second = 0) => new Date(2027, 5, 12, 18, minute, second).getTime()

    /** A day spread out enough to skip through: four moments, and thirty secret notes a minute apart. */
    async function open(page: Page, { moments = true } = {}) {
      await stubOwner(page, 1, [], { wishes: null })
      const stub = { fetched: 0, asked: 0 }
      const reply = (route: Route, data: unknown) =>
        route.fulfill({
          headers: {
            'access-control-allow-origin': new URL(page.url()).origin,
            'access-control-allow-credentials': 'true',
          },
          json: { data },
        })
      const cue = (name: string, createdAt: number) => ({ cue: name, catcherId: null, createdAt })
      await page.route(`${API}/guestbook/admin/events/5/replay`, (route) => {
        stub.fetched++
        return reply(route, {
          title: 'Mei & Jun',
          isCouple: true,
          tableCount: 6,
          guests: [
            { id: 1, nickname: 'Auntie May', avatar, createdAt: time(0, 1) },
            { id: 2, nickname: 'Ben', avatar, createdAt: time(0, 2) },
            { id: 3, nickname: 'Chloe', avatar, createdAt: time(20) },
          ],
          messages: [{ id: 1, guestId: 1, publicText: 'Be happy', createdAt: time(0, 9) }],
          moments: moments
            ? [
                cue('march', time(2)),
                cue('kiss', time(4)),
                cue('lights_on', time(5)),
                cue('cake', time(10)),
                cue('stop', time(10, 2)),
                cue('bouquet', time(30)),
              ]
            : [],
        })
      })
      await page.route(`${API}/guestbook/admin/events/5/replay/notes`, (route) => {
        stub.asked++
        return reply(route, {
          notes: Array.from({ length: 30 }, (_, i) => ({
            id: i + 1,
            guestId: 1,
            nickname: 'Auntie May',
            text: `Note ${i + 1}. May you always be happy together.`,
            createdAt: time(i),
          })),
        })
      })
      await page.goto('/guestbook/5/replay')
      await expect(page.locator('.wall-bar')).toBeVisible()
      // the dev server's own button would lie over the middle of the line
      await page.addStyleTag({ content: '#__vue-devtools-container__ { display: none }' })
      return stub
    }

    const line = (page: Page) => page.getByRole('slider', { name: 'How far through the day' })
    const list = (page: Page) => page.getByRole('combobox', { name: 'Jump to a wedding moment' })
    const playing = (page: Page) => page.locator('.wall [aria-live]')
    const value = async (page: Page) => Number(await line(page).inputValue())
    const idle = (page: Page) => page.locator('.wall--idle')
    /** The bar unseen: idle is not enough, keyboard focus in it keeps it up. */
    const gone = (page: Page, timeout = 10_000) =>
      expect(page.locator('.wall-bar')).toHaveCSS('opacity', '0', { timeout })
    /** A point `share` of the way along the line, as the middle of its thumb goes. */
    const along = async (page: Page, share: number) => {
      const box = (await line(page).boundingBox())!
      return [box.x + 8 + (box.width - 16) * share, box.y + 16] as const
    }
    /** How far along the line a moment's mark is. */
    const markAt = async (page: Page, i: number) => {
      const box = (await line(page).boundingBox())!
      const mark = (await page.locator('.replay-mark').nth(i).boundingBox())!
      return (mark.x + mark.width / 2 - box.x - 8) / (box.width - 16)
    }
    const wake = async (page: Page) => {
      await page.mouse.move(20, 20)
      await page.mouse.move(30, 30)
    }
    const pause = (page: Page) => barButton(page, 'Pause')
    const isPaused = (page: Page) =>
      expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveCount(1)
    const isPlaying = (page: Page) =>
      expect(page.getByRole('button', { name: 'Pause', exact: true })).toHaveCount(1)

    test('is clicked and dragged through, the scene moving once it is let go', async ({ page }) => {
      const stub = await open(page)
      await pause(page)
      await expect(page.locator('.replay-mark')).toHaveCount(4)

      // a mark takes no press from the line under it
      const kiss = await markAt(page, 1)
      await wake(page)
      await page.mouse.click(...(await along(page, kiss + 0.01)))
      await expect(playing(page)).toHaveText('The kiss')
      await expect(line(page)).toHaveAttribute('aria-valuetext', /^6:04\sPM$/)
      await expect(page.locator('.replay-time')).toContainText(/6:04\sPM/)
      await isPaused(page)

      const bouquet = await markAt(page, 3)
      await page.mouse.down()
      await page.mouse.move(...(await along(page, bouquet + 0.02)), { steps: 5 })
      await expect(line(page)).toHaveAttribute('aria-valuetext', /^6:30\sPM$/)
      await expect(playing(page)).toHaveText('The kiss')
      // held still, the bar stays up
      await page.waitForTimeout(3600)
      await expect(idle(page)).toHaveCount(0)
      await page.mouse.up()
      await expect(playing(page)).toHaveText('Bouquet toss')
      await isPaused(page)
      // and it leaves by itself once let go
      await gone(page)

      // taking hold of the thumb and letting go goes nowhere
      await barButton(page, 'Play')
      const max = Number(await line(page).getAttribute('max'))
      const [x, y] = await along(page, (await value(page)) / max)
      await wake(page)
      await page.mouse.move(x, y)
      await page.mouse.down()
      const held = await value(page)
      await page.waitForTimeout(500)
      expect(await value(page)).toBe(held)
      await page.mouse.up()
      await expect.poll(() => value(page)).toBeGreaterThan(held + 300)
      await isPlaying(page)
      expect(stub.fetched).toBe(1)
    })

    test('is moved by the arrow keys, the scene following when they are let go', async ({
      page,
    }) => {
      const stub = await open(page)
      await pause(page)
      const max = Number(await line(page).getAttribute('max'))
      await line(page).focus()
      await page.keyboard.press('End')
      await expect.poll(() => value(page)).toBe(max)
      await expect(line(page)).toHaveAttribute('aria-valuetext', /^6:30\sPM$/)
      // a tenth of the day back, while the flowers are on
      await page.keyboard.press('PageDown')
      await expect(playing(page)).toHaveText('Bouquet toss')
      await page.keyboard.press('Home')
      await expect.poll(() => value(page)).toBe(0)
      await expect(playing(page)).toHaveText('')

      // held down, only the time moves
      for (let i = 0; i < 6; i++) await page.keyboard.down('ArrowRight')
      await expect.poll(() => value(page)).toBe(30_000)
      await expect(playing(page)).toHaveText('')
      await page.keyboard.up('ArrowRight')
      await expect(playing(page)).toHaveText('The kiss')
      await page.keyboard.press('ArrowLeft')
      await expect.poll(() => value(page)).toBe(25_000)
      await expect(playing(page)).toHaveText('Grand march-in')
      await isPaused(page)
      // the keyboard keeps the bar up
      await page.waitForTimeout(3600)
      await expect(page.locator('.wall-bar')).toHaveCSS('opacity', '1')
      expect(stub.fetched).toBe(1)
    })

    test('goes on as it was after a jump, and plays on from the end', async ({ page }) => {
      const stub = await open(page)
      const to = async (share: number) => {
        await wake(page)
        await page.mouse.click(...(await along(page, share)))
      }
      await to(0.5)
      await isPlaying(page)
      await pause(page)
      // paused at the end is still paused on the way back
      await to(1)
      await isPaused(page)
      await to(0.5)
      await isPaused(page)

      await barButton(page, 'Play')
      await barButton(page, '4×')
      await to(0.97)
      // it runs out by itself
      await expect(page.getByRole('button', { name: 'Play', exact: true })).toHaveCount(1, {
        timeout: 20_000,
      })
      await to(0.4)
      await isPlaying(page)
      expect(stub.fetched).toBe(1)
    })

    test('lists the moments by name, and plays the one picked from its start', async ({ page }) => {
      const stub = await open(page)
      await expect(list(page).locator('option')).toHaveText([
        /^6:02\sPM Grand march-in$/,
        /^6:04\sPM The kiss$/,
        /^6:10\sPM Cake cutting$/,
        /^6:30\sPM Bouquet toss$/,
      ])
      const box = (await list(page).boundingBox())!
      expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44)
      // a press on the little arrow is a press on the list
      const caret = (await page.locator('.replay-caret').boundingBox())!
      expect(
        await page.evaluate(
          ([x, y]) => document.elementFromPoint(x!, y!)?.tagName,
          [caret.x + caret.width / 2, caret.y + caret.height / 2],
        ),
      ).toBe('SELECT')
      await pause(page)

      const pick = async (label: string) => {
        await wake(page)
        await list(page).click()
        await list(page).selectOption({ label })
      }
      const cake = await list(page).locator('option', { hasText: 'Cake cutting' }).textContent()
      await pick(cake!)
      await expect(playing(page)).toHaveText('Cake cutting')
      await isPlaying(page)
      // gone at once, not after its few seconds
      await gone(page, 2000)
      await expect(page.locator('.replay-time')).toContainText(/6:10\sPM/)

      // the same one again, from its start again
      const start = await value(page)
      await expect.poll(() => value(page)).toBeGreaterThan(start + 1000)
      await pick(cake!)
      await expect.poll(() => value(page)).toBeLessThan(start + 1000)
      expect(stub.fetched).toBe(1)

      // picked by key, the bar stays with it
      await wake(page)
      await list(page).focus()
      const before = await value(page)
      await page.keyboard.press('ArrowDown')
      expect(await list(page).evaluate((el: HTMLSelectElement) => el.selectedIndex)).toBe(-1)
      expect(await value(page)).toBeGreaterThanOrEqual(before)
      await page.keyboard.press('Escape')
      await list(page).selectOption({ index: 0 })
      await expect(playing(page)).toHaveText('Grand march-in')
      await expect(list(page)).toBeFocused()
      await expect(idle(page)).toHaveCount(0)
    })

    /** Where the line, the list and the notes' switch are touched from above the bar. */
    const aboveBar = async (page: Page) => {
      const y = (await page.locator('.wall-bar').boundingBox())!.y - 4
      const middle = async (control: Locator) => {
        const box = (await control.boundingBox())!
        expect(box.y).toBeLessThan(y)
        return [box.x + box.width / 2, y] as const
      }
      return {
        line: [(await along(page, 0.8))[0], y] as const,
        list: await middle(list(page)),
        toggle: await middle(toggle(page)),
      }
    }
    /** That the press only brought the bar back. */
    const onlyShown = async (page: Page, before: number) => {
      await expect(page.locator('.wall-bar')).toHaveCSS('opacity', '1')
      await page.waitForTimeout(300)
      expect(await value(page)).toBe(before)
      await expect(list(page)).not.toBeFocused()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    }

    test('only brings the bar back with a click that has not moved, above it too', async ({
      page,
    }) => {
      test.slow()
      await open(page)
      await pause(page)
      const spots = await aboveBar(page)
      const before = await value(page)
      for (const spot of [spots.line, spots.list, spots.toggle]) {
        await page.mouse.move(...spot)
        await gone(page)
        await page.mouse.down()
        await page.mouse.up()
        await onlyShown(page, before)
      }
      // with the bar up, the same places are theirs
      await page.mouse.click(...spots.line)
      await expect.poll(() => value(page)).toBeGreaterThan(before + 10_000)
    })

    test('keeps no focus from a click or a drag, so that the bar still goes', async ({ page }) => {
      await open(page)
      await wake(page)
      await page.mouse.click(...(await along(page, 0.5)))
      for (const key of ['Shift', 'Escape', 'Meta']) await page.keyboard.press(key)
      await gone(page)

      // nor the keyboard's, once the mouse is on the line
      await line(page).focus()
      await wake(page)
      await page.mouse.move(...(await along(page, 0.3)))
      await page.mouse.down()
      await page.mouse.move(...(await along(page, 0.6)), { steps: 3 })
      await page.mouse.up()
      await page.keyboard.press('Shift')
      await gone(page)
    })

    test('works out only the last of jumps asked in quick succession', async ({ page }) => {
      await open(page)
      await pause(page)
      const [march, kiss, cake] = await list(page)
        .locator('option')
        .evaluateAll((options) => options.map((o) => (o as HTMLOptionElement).value))
      // every moment the screen says it plays, from here on
      await page.locator('.wall [aria-live]').evaluate((said) => {
        const heard: string[] = []
        Object.assign(window, { heard })
        new MutationObserver(() => heard.push(said.textContent!.trim())).observe(said, {
          childList: true,
          characterData: true,
          subtree: true,
        })
      })
      // a few frames apart, as quick clicks are
      await line(page).evaluate(
        async (input: HTMLInputElement, places) => {
          for (const place of places) {
            input.value = place!
            input.dispatchEvent(new Event('input'))
            input.dispatchEvent(new Event('change'))
            await new Promise((done) => setTimeout(done, 50))
          }
        },
        [march, kiss, march, kiss, cake],
      )
      await expect(playing(page)).toHaveText('Cake cutting')
      expect(await page.evaluate(() => (window as unknown as { heard: string[] }).heard)).toEqual([
        'Cake cutting',
      ])
    })

    test('leaves Cmd and Alt with an arrow on the list to the browser', async ({ page }) => {
      await open(page)
      await wake(page)
      await list(page).focus()
      await page.evaluate(() => {
        const taken: boolean[] = []
        Object.assign(window, { taken })
        window.addEventListener('keydown', (e) => taken.push(e.defaultPrevented))
      })
      await page.keyboard.press('Alt+ArrowLeft')
      await page.keyboard.press('Meta+ArrowLeft')
      // neither the keys held nor the arrows with them
      expect(await page.evaluate(() => (window as unknown as { taken: boolean[] }).taken)).toEqual([
        false,
        false,
        false,
        false,
      ])
    })

    test('has one line that cannot be picked on a day without moments', async ({ page }) => {
      await open(page, { moments: false })
      await expect(list(page).locator('option')).toHaveText(['No wedding moments on this day'])
      await expect(list(page).locator('option')).toBeDisabled()
      await expect(page.locator('.replay-mark')).toHaveCount(0)
    })

    test('shows the notes out by then at once, the newest in view', async ({ page }) => {
      await page.setViewportSize({ width: 1000, height: 500 })
      const stub = await open(page)
      await switchOn(page)
      await pause(page)
      const notes = notesList(page).locator('li')
      /** Takes the line to where a moment began, as a screen reader would. */
      const to = async (name: string) => {
        const option = list(page).locator('option', { hasText: name })
        await line(page).fill((await option.getAttribute('value'))!)
      }
      // the cake was at 6:10, and a note came in at each minute up to it
      await to('Cake cutting')
      await expect(notes).toHaveCount(11)
      await expect(notes.last()).toBeInViewport()
      await to('Bouquet toss')
      await expect(notes).toHaveCount(30)
      await expect(notes.last()).toBeInViewport()
      await notesList(page).hover()
      await page.mouse.wheel(0, -5000)
      await expect(notes.first()).toBeInViewport()
      await to('Grand march-in')
      await expect(notes).toHaveCount(3)
      await expect(notes.last()).toBeInViewport()
      expect(stub.asked).toBe(1)
      expect(stub.fetched).toBe(1)
    })

    test.describe('under a finger', () => {
      test.use({ viewport: { width: 844, height: 390 }, hasTouch: true })

      type Finger = readonly [x: number, y: number, id: number]
      /** Fingers as the browser has them: Playwright's own can only tap. */
      async function fingers(page: Page) {
        const cdp = await page.context().newCDPSession(page)
        return (
          type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
          ...points: Finger[]
        ) =>
          cdp.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: points.map(([x, y, id]) => ({ x, y, id })),
          })
      }
      const share = async (page: Page) =>
        (await value(page)) / Number(await line(page).getAttribute('max'))

      test('is held by one finger, whatever another does', async ({ page }) => {
        await open(page)
        await pause(page)
        const kiss = await markAt(page, 1)
        const bouquet = await markAt(page, 3)
        const first = [...(await along(page, kiss + 0.01)), 0] as const
        const second = [...(await along(page, bouquet + 0.02)), 1] as const
        const touch = await fingers(page)
        await wake(page)
        await touch('touchStart', first)
        await touch('touchStart', first, second)
        await touch('touchEnd', second)
        // still held: nothing has moved, and the bar stays
        await page.waitForTimeout(3600)
        await expect(page.locator('.wall-bar')).toHaveCSS('opacity', '1')
        await expect(playing(page)).toHaveText('')
        expect(await share(page)).toBeCloseTo(kiss + 0.01, 2)
        await touch('touchEnd')
        await expect(playing(page)).toHaveText('The kiss')
      })

      test('moves nothing for a finger the system takes, or one on the thumb', async ({ page }) => {
        await open(page)
        await pause(page)
        await wake(page)
        await page.touchscreen.tap(...(await along(page, 0.5)))
        await expect.poll(() => share(page)).toBeCloseTo(0.5, 2)
        const before = await value(page)
        const touch = await fingers(page)

        // just off the middle of the thumb is still on it
        await wake(page)
        const [x, y] = await along(page, await share(page))
        await touch('touchStart', [x + 6, y, 0])
        await touch('touchEnd')
        await page.waitForTimeout(400)
        expect(await value(page)).toBe(before)

        await wake(page)
        await touch('touchStart', [...(await along(page, 0.8)), 0])
        await touch('touchMove', [...(await along(page, 0.9)), 0])
        await touch('touchCancel')
        await expect.poll(() => value(page)).toBe(before)
        await page.waitForTimeout(400)
        expect(await value(page)).toBe(before)
        // and it is let go of
        await gone(page)
      })

      test('only brings the bar back with the first tap, above it too', async ({ page }) => {
        test.slow()
        await open(page)
        await page.touchscreen.tap(10, 10)
        await page.getByRole('button', { name: 'Pause', exact: true }).tap()
        await gone(page)
        const spots = await aboveBar(page)
        const before = await value(page)
        const inLine = await along(page, 0.8)
        for (const spot of [inLine, spots.line, spots.list, spots.toggle]) {
          await gone(page)
          await page.touchscreen.tap(...spot)
          await onlyShown(page, before)
        }
        // with the bar up, the same places are theirs
        await page.touchscreen.tap(...spots.line)
        await expect.poll(() => value(page)).toBeGreaterThan(before + 10_000)
        await page.touchscreen.tap(...spots.list)
        await expect(list(page)).toBeFocused()
      })
    })
  })

  test('does not take the same choice of the owner twice', async ({ page }) => {
    await stubOwner(page, 1, [], { wishes: null })
    await page.goto('/guestbook/5')
    await page.locator('summary', { hasText: 'Message choices' }).click()
    const panel = page.locator('.choices')
    const add = panel.getByRole('button', { name: 'Add', exact: true })
    for (const name of [/Cheers/, /Best/]) await panel.getByRole('checkbox', { name }).uncheck()
    for (const time of [1, 2]) {
      await panel.getByLabel(/In English/).fill(' Bon voyage! ')
      await add.click()
      await expect(
        panel.getByRole('button', { name: 'Remove: Bon voyage!' }),
        `${time}`,
      ).toHaveCount(1)
    }
    await expect(panel.getByRole('alert')).toContainText('already in your list')
  })

  test('chooses the message choices, and goes back to the standard six', async ({ page }) => {
    const { posted } = await stubOwner(page, 1, [], { wishes: null })
    await page.goto('/guestbook/5')
    const fold = page.locator('summary', { hasText: 'Message choices' })
    await fold.click()
    const panel = page.locator('.choices')
    const save = panel.getByRole('button', { name: 'Save' })
    const add = panel.getByRole('button', { name: 'Add', exact: true })
    const baby = panel.getByRole('checkbox', { name: /Baby soon/ })
    await expect(panel.getByRole('checkbox', { checked: true })).toHaveCount(6)
    await expect(panel).toContainText('6 of 6 chosen')
    // a seventh waits until one is unticked, and says why
    await expect(baby).toBeDisabled()
    await expect(add).toBeDisabled()
    await expect(panel).toContainText('6 is the most a phone fits')
    await expect(save).toBeDisabled()

    await panel.getByRole('checkbox', { name: /Cheers/ }).uncheck()
    await add.click()
    await expect(panel.getByRole('alert')).toContainText('Write it in English')
    await panel.getByLabel(/In English/).fill('x'.repeat(25))
    await add.click()
    await expect(panel.getByRole('alert')).toContainText('at most 24 letters')
    await panel.getByLabel(/In English/).fill('Bon voyage!')
    await panel.getByLabel(/In Chinese/).fill('一路顺风！')
    await panel.getByRole('radio', { name: 'Waving hand' }).check()
    await add.click()
    await expect(panel).toContainText('Bon voyage! · 一路顺风！')
    await expect(panel.getByLabel(/In English/)).toHaveValue('')
    await expect(panel).toContainText('Not saved yet.')
    await save.click()
    await expect(page.getByText('Saved')).toBeVisible()
    expect(posted.at(-1)).toEqual({
      path: '/guestbook/admin/events/5',
      body: {
        wishes: [
          { id: 'congrats' },
          { id: 'ever' },
          { id: 'love' },
          { id: 'lovely' },
          { id: 'best' },
          { icon: 'hi', en: 'Bon voyage!', zh: '一路顺风！' },
        ],
      },
    })
    await expect(save).toBeDisabled()
    await shot(page, 'choices-desktop', true)
    expect(await tall(page)).toEqual([])

    // nothing to save with nothing ticked
    const ticked = panel.getByRole('checkbox', { checked: true })
    while (await ticked.count()) await ticked.first().click()
    await panel.getByRole('button', { name: /^Remove/ }).click()
    await expect(panel).toContainText('Choose at least one.')
    await expect(save).toBeDisabled()
    // their own words are saved: one press does not lose them
    const standard = panel.getByRole('button', { name: 'Use the standard six' })
    const dialog = page.getByRole('dialog')
    const before = posted.length
    await standard.click()
    await expect(dialog).toContainText('The choices you wrote will be deleted.')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(dialog).toBeHidden()
    expect(posted).toHaveLength(before)
    await standard.click()
    await dialog.getByRole('button', { name: 'Confirm' }).click()
    await expect.poll(() => posted.at(-1)?.body).toEqual({ wishes: null })
    await expect(panel.getByRole('checkbox', { checked: true })).toHaveCount(6)
    // with nothing typed there is nothing to ask
    await panel.getByRole('checkbox', { name: /Cheers/ }).uncheck()
    await standard.click()
    await expect.poll(() => posted.length).toBe(before + 2)
    await expect(dialog).toBeHidden()
    await expect(panel.getByRole('checkbox', { checked: true })).toHaveCount(6)

    await page.setViewportSize({ width: 320, height: 568 })
    await panel.getByLabel(/In English/).fill('Congratulations to both!')
    await panel.getByRole('checkbox', { name: /Cheers/ }).uncheck()
    await add.click()
    const sideways = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    )
    expect(sideways).toBe(0)
    expect(await tall(page)).toEqual([])
    await shot(page, 'choices-320', true)
  })

  test('is told when a moment must wait for the march-in, and can reset the stage', async ({
    page,
  }) => {
    const { posted } = await stubOwner(page, 1)
    await page.route(`${API}/guestbook/admin/events/5/cue`, (route) => {
      const headers = {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
        'access-control-allow-headers': 'content-type, x-csrf-token',
      }
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
      posted.push({ path: 'cue', body: route.request().postDataJSON() })
      const { cue } = route.request().postDataJSON()
      const refused = cue === 'toast'
      // as with no screen open: the server keeps a reset all the same
      const data = refused ? { screens: 0, refused } : { screens: cue === 'reset' ? 0 : 1 }
      return route.fulfill({ headers, json: { data } })
    })
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/guestbook/5')
    const panel = page.locator('section.moments')
    await panel.getByRole('button', { name: 'Yum seng toast' }).click()
    await expect(
      page.getByText('The couple are not on stage. Play the grand march-in first.'),
    ).toBeVisible()
    await panel.getByRole('button', { name: 'Farewell' }).click()
    await expect.poll(() => posted.at(-1)?.body).toEqual({ cue: 'farewell' })
    await panel.getByRole('button', { name: 'Reset the stage' }).click()
    await expect.poll(() => posted.at(-1)?.body).toEqual({ cue: 'reset' })
    await expect(
      page.getByText('The stage is reset. The wall screen will open that way.'),
    ).toBeVisible()
    await expect(page.getByText('nothing was shown')).toHaveCount(0)
    expect(await tooSmall(page, '.moments-cue')).toEqual([])
    await panel.scrollIntoViewIfNeeded()
    await shot(page, 'manage-moments-phone')
  })

  test('manages the one QR code, links and messages, then deletes', async ({ page }) => {
    const { posted } = await stubOwner(page, 1)
    await page.goto('/guestbook/5')
    await expect(page.getByText('Congratulations!')).toBeVisible()
    await expect(page.getByText(/Table \d/)).toHaveCount(0)
    // running the night comes first; setting up is below, with the links folded away
    const order = await page
      .locator('.guestbook-page > section')
      .evaluateAll((els) => els.map((el) => el.classList[1]))
    expect(order).toEqual([
      'controls',
      'moments',
      'moderation',
      'couple',
      'settings',
      'links',
      'danger',
    ])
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
    await expect(page).toHaveURL('/')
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
    await page.getByRole('button', { name: 'Read note' }).click()
    await enterCode(page)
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

  test('asks a signed-out visitor to sign in before managing a guestbook', async ({ page }) => {
    await page.route(`${API}/**`, (route) => route.abort())
    await page.goto('/guestbook/5')
    await expect(page.getByRole('dialog').filter({ hasText: 'Login' }).last()).toBeVisible()
  })
})
