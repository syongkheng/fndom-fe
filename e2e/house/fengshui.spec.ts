import { readFileSync } from 'node:fs'
import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { signedOut } from './session'

/** A king bed with its headboard to the main bedroom's window. */
const layout = {
  version: 1,
  plan: 'HDB 5-room',
  custom: [],
  items: [
    {
      uid: 'bed',
      catalogId: 'king',
      name: 'King bed',
      w: 1.83,
      d: 1.98,
      h: 0.6,
      category: 'Bedroom',
      x: 13.4,
      y: 1.1,
      rot: 0,
    },
  ],
}

/** A desk in the middle of the living room, away from anything it would snap to. */
const desk = {
  uid: 'desk',
  catalogId: 'desk',
  name: 'Study desk',
  w: 1.2,
  d: 0.6,
  h: 0.75,
  category: 'Study',
  x: 3,
  y: 4,
  rot: 0,
}

async function openPlanner(page: Page, draft: object = layout) {
  await signedOut(page)
  await page.addInitScript(
    (text) => localStorage.setItem('fndom-house-layout-v1', text),
    JSON.stringify(draft),
  )
  await page.goto('/')
  await expect(page.locator('.house-planner canvas')).toBeVisible()
}

const toggle = (page: Page) => page.getByRole('button', { name: 'Feng shui & sun' })
const panel = (page: Page) => page.getByRole('complementary', { name: 'Feng shui & sun' })
const tab = (page: Page, name: string) => panel(page).getByRole('button', { name, exact: true })

async function chooseUnit(page: Page) {
  await panel(page).getByRole('combobox', { name: 'Block' }).selectOption('28A')
  await panel(page).getByRole('combobox', { name: 'Unit', exact: true }).selectOption('209')
}

test.describe('feng shui and sun', () => {
  test('asks which way the flat faces before reading directions or sun', async ({ page }) => {
    await openPlanner(page)
    await toggle(page).click()

    await expect(panel(page)).toContainText('For interest only, not advice.')
    await expect(panel(page)).toContainText('side with the living room windows')
    await expect(tab(page, 'Eight Mansions')).toBeDisabled()
    await expect(tab(page, 'Sun')).toBeDisabled()
    await expect(page.locator('.info .mirror')).toHaveCount(0)

    await chooseUnit(page)
    await expect(tab(page, 'Sun')).toBeEnabled()
    await expect(panel(page)).toContainText('Faces South-west (207°), mirror image')
    await expect(page.locator('.info .mirror')).toHaveText('Mirror image')

    // remembered in this browser
    await page.reload()
    await toggle(page).click()
    await expect(panel(page)).toContainText('Faces South-west (207°), mirror image')
  })

  test('updates the layout checks as furniture moves', async ({ page }) => {
    await openPlanner(page)
    await toggle(page).click()
    const check = panel(page).locator('[data-check="headWindow"]')
    await expect(check).toContainText('Worth a look')

    await check.getByRole('button', { name: 'Show on plan' }).click()
    for (let i = 0; i < 12; i++) await page.keyboard.press('ArrowDown')

    await expect(check).toContainText('No headboard is under a window.')
  })

  test('draws the eight directions on the floor when asked', async ({ page }) => {
    await openPlanner(page)
    await toggle(page).click()
    await chooseUnit(page)
    await tab(page, 'Eight Mansions').click()
    await expect(panel(page)).toContainText(
      'Faces South-west and sits North-east: a Gen (艮) home, West group.',
    )
    await expect(page.locator('.sector-label')).toHaveCount(0)

    await panel(page).getByRole('checkbox', { name: 'Show the directions on the plan' }).check()
    await expect(page.locator('.sector-label')).toHaveCount(8)
    // the room numbers make way for the names of the directions
    await expect(page.locator('.room-marker').first()).toBeHidden()

    await panel(page).getByRole('button', { name: 'Close' }).click()
    await expect(page.locator('.sector-label')).toHaveCount(0)
    await expect(page.locator('.room-marker').first()).toBeVisible()
  })

  test('keeps the empty-plan card off the plan while the panel is open', async ({ page }) => {
    await openPlanner(page, { ...layout, items: [] })
    const card = page.getByText('Your plan is empty')
    await expect(card).toBeVisible()
    await toggle(page).click()
    await expect(card).toHaveCount(0)
    await panel(page).getByRole('button', { name: 'Close' }).click()
    await expect(card).toBeVisible()
  })

  test('says where the sun comes in for the month and hour chosen', async ({ page }) => {
    await openPlanner(page)
    await toggle(page).click()
    await chooseUnit(page)
    await tab(page, 'Sun').click()
    await panel(page).getByRole('combobox', { name: 'Month' }).selectOption('12')
    await panel(page).getByRole('slider').fill('15')

    await expect(panel(page)).toContainText('The sun is in the South-west')
    await expect(panel(page)).toContainText(/Sun comes in through: .*Main bedroom\./)
  })

  test('leaves the feng shui and sun drawing out of a saved picture', async ({ page }) => {
    await openPlanner(page)
    await toggle(page).click()
    const picture = async () => {
      await page.getByRole('button', { name: 'More' }).click()
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.getByRole('button', { name: 'PNG' }).click(),
      ])
      return readFileSync((await download.path())!)
    }
    // nothing is drawn until the flat's direction is known
    const plain = await picture()

    await panel(page).getByRole('combobox', { name: 'Facing' }).selectOption('90')
    await tab(page, 'Eight Mansions').click()
    await panel(page).getByRole('checkbox', { name: 'Show the directions on the plan' }).check()
    await expect(page.locator('.sector-label')).toHaveCount(8)
    expect((await picture()).equals(plain)).toBe(true)
    // and they are back on the plan afterwards
    await expect(page.locator('.sector-label')).toHaveCount(8)

    await tab(page, 'Sun').click()
    await panel(page).getByRole('slider').fill('9')
    await expect(panel(page)).toContainText('Sun comes in through')
    expect((await picture()).equals(plain)).toBe(true)
  })

  test('leaves the toolbar on one row', async ({ page }) => {
    await page.setViewportSize({ width: 860, height: 700 })
    await openPlanner(page)
    const bar = page.locator('.house-planner .toolbar')
    await expect(bar.getByRole('button', { name: 'Feng shui & sun' })).toHaveCount(0)
    expect((await bar.boundingBox())!.height).toBeLessThan(60)
  })

  test.describe('its button, on a touch screen', () => {
    test.use({ hasTouch: true })

    /**
     * What the button is in the way of, or what is in its way. It must stay clear of the whole plan area,
     * with everything drawn there (the plan, its controls and cards), and of the lines above and below.
     */
    const inTheWay = (page: Page) =>
      toggle(page).evaluate((button) => {
        const b = button.getBoundingClientRect()
        const found = [
          '.house-planner .toolbar',
          '.house-planner .stage',
          '.house-planner .info',
        ].filter((selector) => {
          const o = document.querySelector(selector)!.getBoundingClientRect()
          return (
            b.left < o.right - 0.5 &&
            o.left < b.right - 0.5 &&
            b.top < o.bottom - 0.5 &&
            o.top < b.bottom - 0.5
          )
        })
        for (const [x, y] of [
          [0.5, 0.5],
          [0.1, 0.5],
          [0.9, 0.5],
          [0.5, 0.1],
          [0.5, 0.9],
        ]) {
          const hit = document.elementFromPoint(b.left + b.width * x, b.top + b.height * y)
          if (!button.contains(hit)) found.push(`under ${hit?.className ?? 'nothing: off screen'}`)
        }
        return found
      })

    for (const [width, height] of [
      [320, 640],
      [375, 667],
      [390, 844],
      [568, 320],
      [667, 375],
      [780, 360],
      [812, 375],
      [844, 390],
      [896, 414],
      [932, 430],
      [768, 1024],
      [820, 1180],
      [850, 700],
      [860, 700],
      [1280, 450],
      [1280, 800],
    ]) {
      test(`is in nothing’s way at ${width}×${height}, with an empty plan or a furnished one`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: width!, height: height! })
        await openPlanner(page, { ...layout, items: [] })
        await expect(toggle(page)).toBeInViewport({ ratio: 1 })
        expect(await inTheWay(page)).toEqual([])

        // the card's button is all there, and a tap reaches it
        const sample = page.getByRole('button', { name: 'Sample home' })
        await expect(sample).toBeInViewport({ ratio: 1 })
        await sample.tap()
        await expect(page.getByText('Your plan is empty')).toHaveCount(0)
        await expect(page.locator('.item-label').first()).toBeAttached()
        await expect(panel(page)).toHaveCount(0)
        expect(await inTheWay(page)).toEqual([])
      })
    }

    for (const [width, height] of [
      [568, 320],
      [667, 375],
      [844, 390],
    ]) {
      test(`opens a panel that can be read and closed on a phone held sideways, ${width}×${height}`, async ({
        page,
      }) => {
        await page.setViewportSize({ width: width!, height: height! })
        await openPlanner(page)
        await toggle(page).tap()

        await expect(panel(page).getByRole('button', { name: 'Close' })).toBeInViewport({
          ratio: 1,
        })
        const read = await panel(page)
          .locator('.scroll')
          .evaluate(
            (el) =>
              Math.min(el.getBoundingClientRect().bottom, innerHeight) -
              el.getBoundingClientRect().top,
          )
        expect(read).toBeGreaterThanOrEqual(100)
        expect(
          (await page.locator('.house-planner .stage').boundingBox())!.width,
        ).toBeGreaterThanOrEqual(250)
      })
    }

    test('shows the first-visit tips’ button without scrolling on a phone held sideways', async ({
      page,
    }) => {
      await page.setViewportSize({ width: 844, height: 390 })
      await openPlanner(page, { ...layout, items: [] })
      await expect(page.getByRole('button', { name: 'Got it' })).toBeInViewport({ ratio: 1 })
    })

    test('keeps a tool’s instruction on screen under the open sheet', async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 })
      await openPlanner(page)
      await toggle(page).tap()
      const info = page.locator('.house-planner .info')
      await expect(info).toBeHidden()

      await page.locator('.view-panel > button').tap()
      await page.getByRole('button', { name: 'Measure' }).tap()
      await expect(info).toContainText('Measure: click two points.')
      await expect(info.locator('.hint')).toBeInViewport({ ratio: 1 })
    })
  })

  test('keeps the birth year and gender to the page', async ({ page }) => {
    const sent: string[] = []
    page.on('request', (r) => {
      if (r.url().startsWith('http://api.test.invalid')) sent.push(`${r.url()} ${r.postData()}`)
    })
    await openPlanner(page)
    await toggle(page).click()
    await chooseUnit(page)
    await tab(page, 'Eight Mansions').click()
    await panel(page).getByRole('textbox', { name: 'Birth year' }).fill('1987')
    await panel(page).getByRole('radio', { name: 'Female' }).check()
    await expect(panel(page)).toContainText('Your number is')

    const kept = await page.evaluate(() =>
      [JSON.stringify(localStorage), JSON.stringify(sessionStorage), location.href, document.cookie]
        .join(' ')
        .toLowerCase(),
    )
    expect(kept).not.toContain('1987')
    expect(kept).not.toContain('female')
    expect(sent.join(' ').toLowerCase()).not.toMatch(/1987|female/)
  })

  test('works on a mirrored flat as it looks, and keeps the plan’s own coordinates', async ({
    page,
  }) => {
    await page.addInitScript(() =>
      localStorage.setItem(
        'fndom-house-facing',
        JSON.stringify({ kind: 'manual', bearing: null, mirrored: true }),
      ),
    )
    await openPlanner(page, { ...layout, items: [desk] })
    const labels = page.locator('.item-label', { hasText: 'Study desk' })
    const centre = async (nth = 0) => {
      const box = (await labels.nth(nth).boundingBox())!
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    const stored = () =>
      page.evaluate(
        () =>
          JSON.parse(localStorage.getItem('fndom-house-layout-v1')!).items as {
            x: number
            y: number
            w: number
          }[],
      )
    const drag = async (from: { x: number; y: number }, dx: number) => {
      await page.mouse.move(from.x, from.y)
      await page.mouse.down()
      await page.mouse.move(from.x + dx, from.y, { steps: 8 })
      await page.mouse.up()
    }

    // mirrored: plan x = 3 is on the right half of the screen
    const from = await centre()
    const plan = (await page.locator('.house-planner canvas').boundingBox())!
    expect(from.x).toBeGreaterThan(plan.x + plan.width / 2)

    // dragged to the right on screen, it follows the pointer and moves to a smaller x on the plan
    await drag(from, 60)
    await expect.poll(async () => (await centre()).x - from.x).toBeGreaterThan(40)
    await expect.poll(async () => (await stored())[0].x).toBeLessThan(desk.x - 0.4)

    // pulling its right-hand edge further right widens it that way, the left edge staying put
    const handles = page.locator('.resize-handle')
    await expect(handles).toHaveCount(4)
    const corners = (await Promise.all([0, 1, 2, 3].map((i) => handles.nth(i).boundingBox()))).map(
      (box) => ({ x: box!.x + box!.width / 2, y: box!.y + box!.height / 2 }),
    )
    const right = corners.reduce((a, b) => (a.x + a.y > b.x + b.y ? a : b))
    const leftEdge = Math.min(...corners.map((c) => c.x))
    const before = await stored()
    await drag(right, 60)
    await expect.poll(async () => (await stored())[0].w).toBeGreaterThan(desk.w + 0.5)
    expect((await stored())[0].x).toBeLessThan(before[0].x)
    const moved = await Promise.all([0, 1, 2, 3].map((i) => handles.nth(i).boundingBox()))
    expect(Math.min(...moved.map((box) => box!.x + box!.width / 2))).toBeCloseTo(leftEdge, -1)

    // a copy is pasted where the pointer is
    await page.keyboard.press('ControlOrMeta+c')
    const here = await centre()
    await page.mouse.move(here.x, here.y + 120)
    await page.keyboard.press('ControlOrMeta+v')
    await expect(labels).toHaveCount(2)
    const both = [await centre(0), await centre(1)]
    const pasted = both.reduce((a, b) => (a.y > b.y ? a : b))
    expect(Math.abs(pasted.x - here.x)).toBeLessThan(15)
    expect(Math.abs(pasted.y - (here.y + 120))).toBeLessThan(15)

    // and a right-click finds the piece under the pointer
    await page.mouse.click(pasted.x, pasted.y, { button: 'right' })
    await page
      .getByRole('menu')
      .getByRole('menuitem', { name: /Delete/ })
      .click()
    await expect(labels).toHaveCount(1)
  })

  test('gives the sheet most of a small phone, with the plan still in view', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 })
    await openPlanner(page, { ...layout, items: [desk] })
    await toggle(page).click()

    const plan = (await page.locator('.house-planner .stage').boundingBox())!
    expect(plan.height).toBeGreaterThanOrEqual(170)
    const read = await panel(page)
      .locator('.scroll')
      .evaluate((el) => el.clientHeight)
    expect(read).toBeGreaterThanOrEqual(250)

    // only the idle tip under the plan gave way: a piece's sizes are there as soon as it is selected
    const info = page.locator('.house-planner .info')
    await expect(info).toBeHidden()
    const label = (await page.locator('.item-label', { hasText: 'Study desk' }).boundingBox())!
    await page.mouse.click(label.x + label.width / 2, label.y + label.height / 2)
    await expect(info.locator('.size input')).toHaveCount(3)
    await expect(info.locator('.size')).toBeVisible()
  })

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

    test('opens as a sheet under the plan, with targets a finger can hit', async ({ page }) => {
      await openPlanner(page)
      await toggle(page).tap()
      const sheet = panel(page)
      await expect(sheet).toBeVisible()
      const box = (await sheet.boundingBox())!
      const plan = (await page.locator('.house-planner .stage').boundingBox())!
      expect(box.y).toBeGreaterThanOrEqual(plan.y + plan.height - 1)
      expect(box.width).toBe(390)
      expect(box.y + box.height).toBeLessThanOrEqual(844)
      expect(plan.height).toBeGreaterThanOrEqual(220)

      const short = await sheet
        .locator('button, select, input:not([type=checkbox], [type=radio])')
        .evaluateAll((els) =>
          els
            .filter((el) => el.getBoundingClientRect().height < 44)
            .map((el) => el.outerHTML.slice(0, 80)),
        )
      expect(short).toEqual([])
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth),
      ).toBe(0)

      // the panel says for itself that the flat is mirrored, so the line under the plan gives way
      const info = page.locator('.house-planner .info')
      await chooseUnit(page)
      await expect(sheet).toContainText('mirror image')
      await expect(info).toBeHidden()

      await sheet.getByRole('button', { name: 'Close' }).tap()
      await expect(sheet).toHaveCount(0)
      await expect(toggle(page)).toBeVisible()
      await expect(info.locator('.mirror')).toBeVisible()
    })

    test('has gender choices a finger can hit, in Chinese too', async ({ page }) => {
      await page.addInitScript(() => localStorage.setItem('fndom-locale', 'zh'))
      await openPlanner(page)
      await page.getByRole('button', { name: '风水与日照' }).tap()
      const sheet = page.getByRole('complementary', { name: '风水与日照' })
      await sheet.locator('.facing select').nth(2).selectOption('180')
      await sheet.locator('.tabs button').nth(1).tap()

      const narrow = await sheet.locator('.personal .check').evaluateAll((els) =>
        els
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width < 44 || r.height < 44)
          .map((r) => `${r.width}×${r.height}`),
      )
      await expect(sheet.locator('.personal .check')).toHaveCount(3)
      expect(narrow).toEqual([])
    })
  })
})
