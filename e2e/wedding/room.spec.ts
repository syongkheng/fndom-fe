import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'

/** The big screen on a guest's phone, fed as the server would feed it. */
const API = 'http://api.test.invalid'
const TOKEN = 'a'.repeat(48)
const shots = process.env.GUESTBOOK_SHOTS
const WALL: [number, number] = [1920, 1080]

const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` })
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
const names = ['Auntie May', 'Uncle Bo', 'Wei Ling', '阿明', 'Grandma Lim', 'Jon']
const guests = names.map((nickname, i) => ({ id: i + 1, nickname, avatar }))
/** The guest of this phone just below the couple, the rest about the floor (of 9999). */
const positions = [
  [1, 5200, 900],
  [2, 2500, 3000],
  [3, 7000, 2500],
  [4, 3600, 6500],
  [5, 6400, 6000],
  [6, 1200, 8200],
]
const picture = (more = {}) => ({
  type: 'room',
  full: true,
  v: 2,
  size: WALL,
  guests,
  p: positions,
  moment: ['', 0, 0],
  evening: false,
  notes: [
    [1, 1, 'Congrats to you both!', 0, 60_000],
    [2, 3, '新婚快乐，百年好合', 0, 60_000],
  ],
  ...more,
})

async function open(page: Page) {
  const watched: boolean[] = []
  let tell = (_: unknown) => {}
  await page.route(`${API}/**`, (route) => {
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token, x-guest-token',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    const me = { guestbookId: 5, guest: guests[0], event, messages: [], messagesRemaining: 3 }
    return route.fulfill({ headers, json: { data: me } })
  })
  await page.routeWebSocket(/guestbook\/ws\/phone/, (ws) => {
    tell = (message) => ws.send(JSON.stringify(message))
    ws.onMessage((data) => {
      const frame = JSON.parse(String(data))
      if (frame.type === 'auth') ws.send(JSON.stringify({ type: 'ready', isPaused: false }))
      if (frame.type === 'watch') watched.push(frame.on)
    })
  })
  // already joined, as after a refresh
  await page.addInitScript(
    (token) =>
      localStorage.setItem(
        'guestbookSessions',
        JSON.stringify({ 5: { guestToken: 'b'.repeat(48), joinToken: token } }),
      ),
    TOKEN,
  )
  // where the camera is, as the picture itself has it
  await page.addInitScript(() => {
    const set = CanvasRenderingContext2D.prototype.setTransform as (...n: number[]) => void
    CanvasRenderingContext2D.prototype.setTransform = function (...n: unknown[]) {
      const [zoom, , , , x, y] = n as number[]
      if (this.canvas.closest('.room-view') && (x || y || zoom !== Math.round(zoom))) {
        const { width, height } = this.canvas
        Object.assign(window, { seen: { zoom, x, y, width, height } })
      }
      set.apply(this, n as number[])
    } as typeof CanvasRenderingContext2D.prototype.setTransform
  })
  await page.goto(`/g/${TOKEN}`)
  await expect(page.locator('.pad button').first()).toBeEnabled()
  return { watched, tell: (message: unknown) => tell(message) }
}

const roomCanvas = (page: Page) => page.locator('.room-view')
const plain = (page: Page) => page.locator('.room-plain')
const pad = (page: Page) => page.locator('.pad').boundingBox()

async function goLive(page: Page, room: Awaited<ReturnType<typeof open>>, more = {}) {
  await expect.poll(() => room.watched).toContain(true)
  room.tell(picture(more))
  await expect(roomCanvas(page)).toBeVisible()
  await expect(plain(page)).toBeHidden()
}

/**
 * The couple against what the picture shows, worked out by the app's own functions: 'whole' when they
 * are all in it, 'out' when none of them is, 'cut' otherwise.
 */
const couple = (page: Page, moment: string | null) =>
  page.evaluate(
    async ([wall, tables, moment]) => {
      const from = '/src/utilities/guestbook'
      const world = await import(/* @vite-ignore */ `${from}/world.ts`)
      const moments = await import(/* @vite-ignore */ `${from}/moments.ts`)
      const camera = await import(/* @vite-ignore */ `${from}/camera.ts`)
      const render = await import(/* @vite-ignore */ `${from}/render.ts`)
      const [width, height] = wall as [number, number]
      const layout = world.layoutWorld(tables as number, width, height)
      const stage = render.marksOf(layout)
      const { seen } = window as never as {
        seen: { zoom: number; x: number; y: number; width: number; height: number }
      }
      // the moment's own places, late enough for them to have got there
      const at = moments.coupleAt(moment as string | null, 4000, stage, false, false)
      const box = camera.coupleBox(at, world.pixel(layout))
      const left = box.x * seen.zoom + seen.x
      const top = box.y * seen.zoom + seen.y
      const right = left + box.width * seen.zoom
      const bottom = top + box.height * seen.zoom
      const slack = 2
      if (left >= -slack && top >= -slack && right <= seen.width + slack) {
        if (bottom <= seen.height + slack) return 'whole'
      }
      const out = left >= seen.width - slack || right <= slack
      return out || top >= seen.height - slack || bottom <= slack ? 'out' : 'cut'
    },
    [WALL, event.tableCount, moment] as const,
  )

for (const [width, height] of [
  [320, 568],
  [375, 553],
  [390, 844],
] as const) {
  test.describe(`a guest’s phone of ${width}×${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true })

    test('shows the big screen without moving the controls or needing a scroll', async ({
      page,
    }) => {
      const room = await open(page)
      await expect(plain(page)).toBeVisible()
      await expect(roomCanvas(page)).toBeHidden()
      const before = await pad(page)
      await shot(page, `plain-${width}x${height}`)

      await goLive(page, room)
      expect(await pad(page)).toEqual(before)
      const over = await page.evaluate(() => {
        const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement
        return [scrollWidth - clientWidth, scrollHeight - clientHeight]
      })
      expect(over).toEqual([0, 0])
      const view = (await roomCanvas(page).boundingBox())!
      expect(view.height).toBeGreaterThanOrEqual(width < 360 || height <= 640 ? 120 : 180)
      expect(view.height).toBeLessThanOrEqual(260)
      // what is said is under the picture, never over it
      const says = page.getByRole('status')
      await expect(says).toHaveText('Walk me around! Tap the picture to see everyone.')
      expect((await says.boundingBox())!.y).toBeGreaterThanOrEqual(view.y + view.height)
      for (const button of await page.locator('.pad button, .step-more button').all()) {
        expect((await button.boundingBox())!.height).toBeGreaterThanOrEqual(44)
      }
      await page.waitForTimeout(400)
      expect(await couple(page, null)).not.toBe('cut')
      await shot(page, `close-${width}x${height}`)

      await roomCanvas(page).click()
      await expect(says).toHaveText('Tap the picture to come back to me.')
      await page.waitForTimeout(200)
      expect(await couple(page, null)).toBe('whole')
      await shot(page, `whole-${width}x${height}`)
      await roomCanvas(page).click()

      room.tell({ type: 'room', v: 2, moment: ['kiss', 0, 0] })
      room.tell({ type: 'cue', cue: 'kiss' })
      await page.waitForTimeout(600)
      expect(await couple(page, 'kiss')).toBe('whole')
      expect(await pad(page)).toEqual(before)
      await shot(page, `moment-${width}x${height}`)
    })
  })
}

test.describe('while the room says goodbye', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('greys what cannot be done, and lets a guest still in the room wave', async ({ page }) => {
    const room = await open(page)
    await goLive(page, room)
    const arrow = page.locator('.pad button').first()
    const jump = page.getByRole('button', { name: 'Jump' })
    const hi = page.getByRole('button', { name: 'Say hi' })

    room.tell({ type: 'room', v: 2, moment: ['farewell', 0, 0] })
    await expect(arrow).toBeDisabled()
    await expect(jump).toBeDisabled()
    await expect(hi).toBeEnabled()
    await expect(page.getByRole('status')).toHaveText('Goodbye! We are all heading home.')
    await shot(page, 'farewell-390x844')

    // far enough on that this guest has left
    room.tell({ type: 'room', v: 2, moment: ['farewell', 25_000, 0] })
    await expect(hi).toBeDisabled()

    // it is over, and pressing anything brings them back
    room.tell({ type: 'room', v: 2, moment: ['', 0, 0] })
    await expect(arrow).toBeEnabled()
    await expect(jump).toBeEnabled()
    await expect(hi).toBeEnabled()
  })

  test('offers no tap while the whole screen is all there is to see', async ({ page }) => {
    const room = await open(page)
    await goLive(page, room)
    const says = page.getByRole('status')
    await expect(says).toHaveText('Walk me around! Tap the picture to see everyone.')
    // the guest of this phone has gone home with everyone: the picture is of the whole screen
    room.tell({ type: 'room', v: 2, stage: ['gone', []] })
    const plainly = 'Walk me around! Find my gold arrow on the big screen.'
    await expect(says).toHaveText(plainly)
    // a finger lands on it all the same, though to Playwright a disabled control is not to be clicked
    await roomCanvas(page).click({ force: true })
    await expect(says).toHaveText(plainly)
    // back again, the picture is theirs, and a tap is offered
    room.tell({ type: 'room', v: 2, stage: ['gone', [1]] })
    await expect(says).toHaveText('Walk me around! Tap the picture to see everyone.')
  })
})

test.describe('when the room cannot be shown', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true })

  test('goes back to the plain picture, and returns', async ({ page }) => {
    const room = await open(page)
    await goLive(page, room)
    const before = await pad(page)

    // the screen has gone, or its switch is off
    room.tell({ type: 'room_off' })
    await expect(plain(page)).toBeVisible()
    await expect(roomCanvas(page)).toBeHidden()
    await expect(page.getByRole('status')).toContainText('Walk me around!')
    expect(await pad(page)).toEqual(before)

    await goLive(page, room)
    // a screen of another release
    room.tell({ type: 'room', v: 99 })
    await expect(plain(page)).toBeVisible()
    await goLive(page, room)
    await page.getByRole('button', { name: 'Say hi' }).click()
    await expect(page.getByRole('status')).toContainText('I am waving')
  })

  test('gives up on a screen gone quiet, and asks again', async ({ page }) => {
    await page.clock.install()
    const room = await open(page)
    await goLive(page, room)
    const asked = room.watched.length
    await page.clock.runFor(13_000)
    await expect(plain(page)).toBeVisible()
    expect(room.watched.slice(asked)).toContain(true)
  })

  test('stops asking while the phone is put away', async ({ page }) => {
    const room = await open(page)
    await goLive(page, room)
    const hide = (hidden: boolean) =>
      page.evaluate((hidden) => {
        Object.defineProperty(document, 'visibilityState', {
          configurable: true,
          get: () => (hidden ? 'hidden' : 'visible'),
        })
        document.dispatchEvent(new Event('visibilitychange'))
      }, hidden)
    await hide(true)
    await expect.poll(() => room.watched.at(-1)).toBe(false)
    await hide(false)
    await expect.poll(() => room.watched.at(-1)).toBe(true)
  })

  test('keeps the plain picture, and asks for nothing, on a phone turned sideways', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 844, height: 390 })
    const room = await open(page)
    await page.waitForTimeout(500)
    await expect(page.locator('.room')).toHaveCount(0)
    expect(room.watched).toEqual([])
  })

  test('works as before if the picture’s code does not arrive', async ({ page }) => {
    const errors: string[] = []
    page.on('pageerror', (error) => errors.push(error.message))
    await page.route(/RoomView\.vue/, (route) => route.abort())
    const room = await open(page)
    await page.waitForTimeout(500)
    await expect(plain(page)).toBeVisible()
    await page.getByRole('button', { name: 'Say hi' }).click()
    await expect(page.getByRole('status')).toContainText('I am waving')
    expect(room.watched).toEqual([])
    expect(errors).toEqual([])
  })
})

test.describe('the big screen’s switch for phones', () => {
  test.use({ viewport: { width: 1512, height: 982 } })

  test('gives up the lead when off, and says when phones follow another screen', async ({
    page,
  }) => {
    const sent: { type: string; off?: boolean }[] = []
    let tell = (_: unknown) => {}
    await page.routeWebSocket(/guestbook\/ws\/wall/, (ws) => {
      tell = (message) => ws.send(JSON.stringify(message))
      ws.onMessage((data) => {
        const frame = JSON.parse(String(data))
        sent.push(frame)
        if (frame.type !== 'auth') return
        tell({ type: 'snapshot', ...event, guests, messages: [] })
        // as the server does: a screen that opened earlier has the phones
        tell({ type: 'report', on: false, lead: false })
      })
    })
    await page.goto(`/guestbook/wall#${TOKEN}`)

    // where the couple are is said too, and is another matter
    const switched = () => sent.filter((f) => f.type !== 'stage').at(-1)
    const toggle = page.getByRole('button', { name: 'Show the room on phones' })
    const note = page.getByText('Phones are following another screen.')
    await page.mouse.move(400, 400)
    await expect(note).toBeVisible()
    await shot(page, 'wall-not-followed')
    // every snapshot is answered with the switch: a flick made while it was on its way is lost
    await expect.poll(() => switched()).toEqual({ type: 'scene', v: 2, off: false })

    // said even though this screen was never asked for anything
    await toggle.click()
    await expect.poll(() => switched()).toEqual({ type: 'scene', v: 2, off: true })
    await expect(note).toBeHidden()

    // and it says so again when it connects
    await page.reload()
    await expect.poll(() => sent.filter((f) => f.type === 'auth').length).toBe(2)
    expect(sent.filter((f) => f.type === 'auth').at(-1)).toMatchObject({ off: true })
    await expect.poll(() => switched()).toEqual({ type: 'scene', v: 2, off: true })

    await page.mouse.move(500, 500)
    await toggle.click()
    await expect.poll(() => switched()).toEqual({ type: 'scene', v: 2, off: false })
    await expect(note).toBeVisible()
    tell({ type: 'report', on: false, lead: true })
    await expect(note).toBeHidden()
  })
})
