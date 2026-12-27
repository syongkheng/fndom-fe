import type { Locator, Page } from '@playwright/test'
import { expect, test } from '../fixtures'

const API = 'http://api.test.invalid'
const PHONE = { width: 390, height: 844 }

/** A signed-out visitor, as the landing page asks the backend. */
async function stubApi(page: Page) {
  await page.route(`${API}/**`, (route) => {
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const signedOut = route.request().url().endsWith('/auth/verification')
    const data = signedOut ? { exist: false, roles: [] } : []
    return route.fulfill({ headers, json: { data } })
  })
}

/** What leaves the page from now on: calls to the API, and sockets other than Vite's own. */
function traffic(page: Page) {
  const sent: string[] = []
  page.on('request', (request) => {
    if (request.url().startsWith(API)) sent.push(`${request.method()} ${request.url()}`)
  })
  page.on('websocket', (socket) => {
    if (!socket.url().startsWith('ws://localhost')) sent.push(socket.url())
  })
  return sent
}

const stored = (page: Page) =>
  page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }]))
const scrolled = (page: Page) => page.evaluate(() => window.scrollY)

/** Everything in the demo that reaches past the sides of the screen. */
const outside = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll('.try *, .try-dialog *')]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        return r.width > 0 && (r.left < -0.5 || r.right > window.innerWidth + 0.5)
      })
      .map((el) => el.outerHTML.slice(0, 80)),
  )

/** How far the phone's screen runs on below its frame. */
const cutOff = (phone: Locator) => phone.evaluate((el) => el.scrollHeight - el.clientHeight)

/** "Write my own" is all there at first sight, not under the bar that sits on the frame's foot. */
async function ownCardShows(phone: Locator) {
  const card = await phone.locator('.wish:has(input[value="own"])').boundingBox()
  const bar = await phone.locator('.step-bar').boundingBox()
  expect(card!.y + card!.height).toBeLessThanOrEqual(bar!.y)
  expect(await cutOff(phone)).toBeLessThanOrEqual(0)
}

const openButton = (page: Page) => page.getByRole('button', { name: 'Try it', exact: true })
const demoDialog = (page: Page) => page.getByRole('dialog', { name: 'Try it yourself' })

test.describe('the demo on the wedding landing page', () => {
  test('works in the page on a wide screen, with nothing sent or stored', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await stubApi(page)
    await page.goto('/')
    const demo = page.locator('.try')
    await expect(demo.getByRole('heading', { name: 'The big screen' })).toBeVisible()
    await expect(demo.getByRole('heading', { name: 'A guest’s phone' })).toBeVisible()
    await expect(demo.locator('canvas.demo-wall')).toBeVisible()
    await expect(openButton(page)).toHaveCount(0)
    await page.waitForLoadState('networkidle')
    const sent = traffic(page)
    const before = await stored(page)
    await demo
      .locator('.board')
      .evaluate((el) => window.scrollBy(0, el.getBoundingClientRect().top - 80))

    const phone = demo.locator('.demo-phone')
    const says = phone.getByRole('status')
    await expect(says).toContainText('Walk me around!')
    await phone.getByRole('button', { name: 'Move left' }).click()

    // the arrow keys walk, and leave the page where it is
    await phone.getByRole('button', { name: 'Move up' }).focus()
    const at = await scrolled(page)
    await page.keyboard.press('ArrowDown')
    await page.keyboard.press('ArrowDown')
    await page.waitForTimeout(300)
    expect(await scrolled(page)).toBe(at)

    await phone.getByRole('button', { name: 'Jump' }).click()
    await phone.getByRole('button', { name: 'Say hi' }).click()
    await expect(says).toContainText('I am waving')

    // a wheel over the phone still scrolls the page
    const above = await scrolled(page)
    await phone.hover()
    await page.mouse.wheel(0, 200)
    await expect.poll(() => scrolled(page)).toBeGreaterThan(above)
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), above)

    await phone.getByRole('button', { name: 'Send a message' }).click()
    await expect(phone.getByRole('radio', { name: 'Secret note' })).toBeHidden()
    await ownCardShows(phone)
    // writing does not drag the page along, away from the big screen (measured once the new screen
    // takes taps: a tap that must wait makes Playwright scroll about on its own)
    await expect(phone).not.toHaveClass(/guest--settling/)
    const held = await scrolled(page)
    await phone.getByText('Write my own').click()
    await expect(phone.getByRole('textbox')).toBeFocused()
    await page.waitForTimeout(300)
    expect(await scrolled(page)).toBe(held)
    await phone.getByRole('textbox').fill('Much love to you both')
    await phone.getByRole('button', { name: 'Send to the big screen' }).click()
    await expect(says).toContainText('Your message will pop up')
    await expect(phone.getByRole('button', { name: /Again in \d+s/ })).toBeDisabled()

    await phone.getByRole('button', { name: 'Change my look' }).click()
    await expect(phone.getByRole('button', { name: 'Make my own' })).toBeHidden()
    expect(await cutOff(phone)).toBeLessThanOrEqual(0)
    await phone.locator('.tile').first().click()
    await expect(says).toBeVisible()

    expect(sent).toEqual([])
    expect(await stored(page)).toBe(before)

    await page.getByRole('button', { name: '中', exact: true }).click()
    await expect(demo.getByRole('heading', { name: '大屏幕' })).toBeVisible()
    await phone.getByRole('button', { name: '送上祝福' }).click()
    await ownCardShows(phone)
    expect(sent).toEqual([])
  })

  test('on a phone opens over the whole screen, fetched only then', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await stubApi(page)
    const loaded: string[] = []
    page.on('request', (request) => loaded.push(request.url()))
    const fetched = () => loaded.filter((url) => /Demo(Board|Phone|Wall)/.test(url))
    await page.goto('/')
    // well inside the screen, so that the tap itself scrolls nothing
    await openButton(page).evaluate((el) => el.scrollIntoView({ block: 'center' }))
    await page.waitForLoadState('networkidle')
    expect(fetched()).toEqual([])
    const sent = traffic(page)
    const before = await stored(page)
    const at = await scrolled(page)
    expect(at).toBeGreaterThan(0)

    await openButton(page).click()
    const dialog = demoDialog(page)
    await expect(dialog.locator('canvas.demo-wall')).toBeVisible()
    await expect(page).toHaveURL('/#try')
    await expect(dialog).toContainText('It is only a demo: nothing is saved or sent.')
    expect(fetched()).not.toEqual([])
    // the focus is in the demo, and the page behind stays put
    expect(await dialog.evaluate((el) => el.contains(document.activeElement))).toBe(true)
    // over the header, where nothing but the lock keeps a scroll from the page
    await dialog.getByRole('button', { name: 'Close' }).hover()
    await page.mouse.wheel(0, 600)
    await page.waitForTimeout(300)
    expect(await scrolled(page)).toBe(at)

    await dialog.getByRole('button', { name: 'Say hi' }).click()
    await dialog.getByRole('button', { name: 'Send a message' }).click()
    await dialog.getByText('Write my own').click()
    await dialog.getByRole('textbox').fill('Much love')
    expect(await scrolled(page)).toBe(at)
    await dialog.getByRole('button', { name: 'Send to the big screen' }).click()
    await expect(dialog.getByRole('button', { name: /Again in \d+s/ })).toBeVisible()
    expect(sent).toEqual([])
    expect(await stored(page)).toBe(before)

    const closedAgain = async () => {
      await expect(dialog).toBeHidden()
      await expect(page).toHaveURL('/')
      await expect(openButton(page)).toBeFocused()
      expect(await scrolled(page)).toBe(at)
    }
    await dialog.getByRole('button', { name: 'Close' }).click()
    await closedAgain()

    await openButton(page).click()
    await expect(dialog.locator('canvas.demo-wall')).toBeVisible()
    await page.keyboard.press('Escape')
    await closedAgain()

    await openButton(page).click()
    await expect(dialog.locator('canvas.demo-wall')).toBeVisible()
    await page.goBack()
    await closedAgain()

    // and the page scrolls again
    await page.mouse.wheel(0, 200)
    await expect.poll(() => scrolled(page)).toBeGreaterThan(at)
    expect(sent).toEqual([])
  })

  test('goes back only once for a double tap on Close', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await stubApi(page)
    // somewhere to fall back to, were it to go back twice
    await page.goto('/?first')
    await page.goto('/')
    await openButton(page).click()
    await expect(demoDialog(page).locator('canvas.demo-wall')).toBeVisible()

    await demoDialog(page).getByRole('button', { name: 'Close' }).dblclick()

    await expect(demoDialog(page)).toBeHidden()
    await page.waitForTimeout(500)
    await expect(page).toHaveURL('/')
  })

  test('opened from its link closes onto the page', async ({ page }) => {
    await page.setViewportSize(PHONE)
    await stubApi(page)
    await page.goto('/#try')
    const dialog = demoDialog(page)
    await expect(dialog.locator('canvas.demo-wall')).toBeVisible()

    await dialog.getByRole('button', { name: 'Close' }).click()

    await expect(dialog).toBeHidden()
    await expect(page).toHaveURL('/')
    await expect(openButton(page)).toBeVisible()
  })

  for (const width of [320, 360]) {
    test(`fits a ${width}px screen, on each of its screens`, async ({ page }) => {
      await page.setViewportSize({ width, height: 640 })
      await stubApi(page)
      await page.goto('/')
      await openButton(page).scrollIntoViewIfNeeded()
      expect(await outside(page)).toEqual([])

      await openButton(page).click()
      const dialog = demoDialog(page)
      await expect(dialog.locator('canvas.demo-wall')).toBeVisible()
      const fits = async () => {
        // past the dialog's opening animation
        await page.waitForTimeout(500)
        expect(await outside(page)).toEqual([])
        const body = dialog.locator('.el-dialog__body')
        expect(await body.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0)
      }
      await fits()
      await dialog.getByRole('button', { name: 'Send a message' }).click()
      await dialog.getByText('Write my own').click()
      await fits()
      await dialog.getByRole('button', { name: 'Later' }).click()
      await dialog.getByRole('button', { name: 'Change my look' }).click()
      await fits()
    })
  }
})
