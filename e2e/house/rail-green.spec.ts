import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { drawn, signedOut } from './session'

const canvas = (page: Page) => page.locator('.stage .host canvas')
const stage = (page: Page) => page.locator('.stage')
const find = (page: Page) => page.locator('.rail-green .find')
const flat = (page: Page) => find(page).locator('.flat')
const blockLabel = (page: Page, block: string) =>
  page.locator('.site-block-label', { hasText: block })

async function open(page: Page) {
  await signedOut(page)
  await page.goto('/rail-green')
  await expect(canvas(page)).toBeVisible()
}

async function choose(page: Page, block: string, unit: string) {
  await find(page).getByRole('combobox', { name: 'Block' }).selectOption(block)
  await find(page).getByRole('combobox', { name: 'Unit', exact: true }).selectOption(unit)
}

/** Where a block's number sits inside the model's box. */
async function place(page: Page, block: string) {
  const label = (await blockLabel(page, block).boundingBox())!
  const box = (await stage(page).boundingBox())!
  return { x: label.x - box.x, y: label.y - box.y }
}

test.describe('Rail Green page', () => {
  test('is public, with a footer, a card on the landing page and a menu entry', async ({
    page,
  }) => {
    await signedOut(page)
    await page.goto('/')
    await page.getByRole('link', { name: /Rail Green I & II in 3D/ }).click()

    await expect(page).toHaveURL('/rail-green')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rail Green I & II in 3D')
    await expect(page.locator('footer.footer')).toBeVisible()
    await expect(canvas(page)).toBeVisible()
    await expect(page.locator('.site-block-label')).toHaveCount(12)
    // every block alike: nothing chosen to begin with
    await expect(find(page).getByRole('combobox', { name: 'Block' })).toHaveValue('')
    await expect(flat(page)).toHaveCount(0)

    await page.goto('/privacy')
    await page.getByRole('button', { name: 'Open menu' }).click()
    await page
      .getByRole('dialog', { name: 'Menu' })
      .getByRole('link', { name: 'Rail Green in 3D' })
      .click()
    await expect(page).toHaveURL('/rail-green')
  })

  test('opens a 5-room flat in the planner, set up to match', async ({ page }) => {
    await open(page)
    await choose(page, '28A', '209')
    await expect(flat(page)).toContainText('Block 28A, unit 209')
    await expect(flat(page)).toContainText('South-west (207°)')

    await flat(page).getByRole('button', { name: 'Furnish this flat' }).click()

    await expect(page).toHaveURL('/')
    await expect(page.locator('.house-planner canvas')).toBeVisible()
    await expect(page.locator('.info .mirror')).toHaveText('Mirror image')
    await expect(page.getByText('The planner is set to this flat')).toBeVisible()
  })

  test('opens the planner itself for a first-time visitor', async ({ page }) => {
    await open(page)
    await page.locator('.rail-green a.open').click()

    await expect(page).toHaveURL('/')
    await expect(page.locator('.house-planner canvas')).toBeVisible()
  })

  for (const width of [320, 360]) {
    test(`keeps the block numbers apart and by their own blocks on a ${width}px phone`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 640 })
      await open(page)
      for (const view of ['Reset view', 'Top view', 'Face north']) {
        await page.getByRole('button', { name: view, exact: true }).click()
        await drawn(page)
        const seen = await stage(page).evaluate((el) => {
          const boxes = (selector: string) =>
            [...el.querySelectorAll<HTMLElement>(selector)]
              .map((e) => e.getBoundingClientRect())
              .filter((r) => r.width > 0)
          const meet = (a: DOMRect, b: DOMRect) =>
            a.left < b.right - 0.5 &&
            b.left < a.right - 0.5 &&
            a.top < b.bottom - 0.5 &&
            b.top < a.bottom - 0.5
          const numbers = boxes('.site-block-label')
          const others = [...numbers, ...boxes('button')]
          const clashes = numbers.filter((a) => others.some((b) => a !== b && meet(a, b))).length

          // a tag's own transform says where its block's roof is on screen, wherever the tag has stepped to
          const tags = [...el.querySelectorAll<HTMLElement>('.site-block-label')]
          const layer = tags[0]!.parentElement!.getBoundingClientRect()
          const places = tags.map((tag) => {
            const [, x, y] = tag.style.transform.match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\)/)!
            const r = tag.getBoundingClientRect()
            return {
              roof: [Number(x), Number(y)],
              at: [r.left + r.width / 2 - layer.left, r.top + r.height / 2 - layer.top],
            }
          })
          const far = (a: number[], b: number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!)
          const astray = places.filter((p) =>
            places.some((o) => far(p.at, o.roof) < far(p.at, p.roof)),
          ).length
          return { numbers: numbers.length, clashes, astray }
        })
        expect(seen, view).toEqual({ numbers: 12, clashes: 0, astray: 0 })
      }
    })
  }

  test('says there is no floor plan for other flat types', async ({ page }) => {
    await open(page)
    await choose(page, '28A', '201')
    await expect(flat(page).getByRole('button', { name: 'Furnish this flat' })).toBeDisabled()
    await expect(flat(page)).toContainText('There is no floor plan for this flat type yet.')
  })

  test('finds a flat by tapping it on the model', async ({ page }) => {
    await open(page)
    await page.getByRole('button', { name: 'Top view' }).click()
    await drawn(page)

    // the number sits over the middle of the block, where the lifts are: try the flats round it
    const label = (await blockLabel(page, '28A').boundingBox())!
    const [x, y] = [label.x + label.width / 2, label.y + label.height / 2]
    const around = [14, 20, 26].flatMap((r) =>
      Array.from({ length: 12 }, (_, i) => [
        x + r * Math.cos((i * Math.PI) / 6),
        y + r * Math.sin((i * Math.PI) / 6),
      ]),
    )
    for (const [px, py] of around) {
      await page.mouse.click(px, py)
      if (await flat(page).count()) break
    }
    await expect(flat(page)).toContainText('Block 28A')
    await expect(find(page).getByRole('combobox', { name: 'Block' })).toHaveValue('28A')
  })

  test('scrolls with the wheel in the page, and zooms only in full screen', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 })
    await open(page)
    await drawn(page)
    const before = await place(page, '28A')
    const box = (await stage(page).boundingBox())!

    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.wheel(0, 200)
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
    await drawn(page)
    expect((await place(page, '28A')).x).toBeCloseTo(before.x, 0)
    await expect(canvas(page)).toHaveCSS('touch-action', 'pan-y')

    await page.evaluate(() => window.scrollTo(0, 0))
    await page.getByRole('button', { name: 'Explore full screen' }).click()
    await expect.poll(() => canvas(page).evaluate((el) => el.clientWidth)).toBe(1280)
    expect(await stage(page).boundingBox()).toEqual({ x: 0, y: 0, width: 1280, height: 800 })
    await expect(canvas(page)).toHaveCSS('touch-action', 'none')
    await drawn(page)
    const full = await place(page, '28A')

    await page.mouse.move(640, 400)
    await page.mouse.wheel(0, -400)
    await expect
      .poll(async () => Math.abs((await place(page, '28A')).x - full.x))
      .toBeGreaterThan(20)
    expect(await page.evaluate(() => window.scrollY)).toBe(0)

    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'Explore full screen' })).toBeFocused()
    await expect.poll(async () => (await stage(page).boundingBox())!.width).toBeLessThan(1000)
  })

  test('turns, looks down and faces north', async ({ page }) => {
    await open(page)
    const needle = page.locator('.compass svg')
    const turned = () => needle.evaluate((el) => el.style.transform)
    const home = await turned()

    await page.getByRole('button', { name: 'Face north', exact: true }).click()
    await expect.poll(turned).toBe('rotate(0deg)')
    await page.getByRole('button', { name: 'Reset view' }).click()
    await expect.poll(turned).toBe(home)

    // from above with north up, the strip of blocks runs from north-west to south-east
    await page.getByRole('button', { name: 'Top view' }).click()
    await drawn(page)
    const [first, middle, last] = [
      await place(page, '32A'),
      await place(page, '30B'),
      await place(page, '28A'),
    ]
    expect(first.x).toBeLessThan(middle.x)
    expect(middle.x).toBeLessThan(last.x)
    expect(first.y).toBeLessThan(middle.y)
    expect(middle.y).toBeLessThan(last.y)
  })

  for (const width of [320, 390]) {
    test(`fits a ${width}px phone, with targets a finger can hit`, async ({ page }) => {
      await page.setViewportSize({ width, height: 700 })
      await open(page)
      await choose(page, '28A', '209')
      await expect(flat(page)).toBeVisible()

      const faults = await page.evaluate(() => {
        const wide = document.documentElement.scrollWidth - window.innerWidth
        const bad = [
          ...document.querySelectorAll(
            '.rail-green button, .rail-green select, .rail-green input, .rail-green a',
          ),
        ]
          .filter((el) => {
            const r = el.getBoundingClientRect()
            return r.width > 0 && (r.left < 0 || r.right > window.innerWidth || r.height < 44)
          })
          .map((el) => el.outerHTML.slice(0, 80))
        return { wide, bad }
      })
      expect(faults).toEqual({ wide: 0, bad: [] })
    })
  }

  test('speaks Chinese', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('fndom-locale', 'zh'))
    await open(page)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Rail Green I & II 3D 模型')
    await expect(page.locator('.site-name-label', { hasText: '兀兰路' })).toBeVisible()
  })
})
