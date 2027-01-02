import type { Page } from '@playwright/test'
import { expect, test } from '../fixtures'
import { signedOut } from './session'

/** A king bed with its headboard to the main bedroom's window. */
const layout = {
  version: 1,
  plan: 'HDB 5-room',
  custom: [],
  items: [
    { uid: 'bed', catalogId: 'king', name: 'King bed', w: 1.83, d: 1.98, h: 0.6, category: 'Bedroom', x: 13.4, y: 1.1, rot: 0 },
  ],
}

async function openPlanner(page: Page) {
  await signedOut(page)
  await page.addInitScript(
    (text) => localStorage.setItem('fndom-house-layout-v1', text),
    JSON.stringify(layout),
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

    await panel(page).getByRole('button', { name: 'Close' }).click()
    await expect(page.locator('.sector-label')).toHaveCount(0)
  })

  test('says where the sun comes in for the month and hour chosen', async ({ page }) => {
    await openPlanner(page)
    await toggle(page).click()
    await chooseUnit(page)
    await tab(page, 'Sun').click()
    await panel(page).getByRole('combobox', { name: 'Month' }).selectOption('12')
    await panel(page).getByRole('slider').fill('9')

    await expect(panel(page)).toContainText('The sun is in the South-east')
    await expect(panel(page)).toContainText('Sun comes in through: Main bedroom.')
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
      expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBe(0)

      await sheet.getByRole('button', { name: 'Close' }).tap()
      await expect(sheet).toHaveCount(0)
      await expect(toggle(page)).toBeVisible()
    })
  })
})
