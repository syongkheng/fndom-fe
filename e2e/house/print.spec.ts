import { readFileSync } from 'node:fs'
import { expect, test } from '../fixtures'
import { signedOut } from './session'

/** The headers vercel.json sends with every page. */
const headers = Object.fromEntries(
  (
    JSON.parse(readFileSync(new URL('../../vercel.json', import.meta.url), 'utf8')) as {
      headers: { headers: { key: string; value: string }[] }[]
    }
  ).headers[0]!.headers.map(({ key, value }) => [key.toLowerCase(), value]),
)

test('the print frame still fills with the anti-framing headers on', async ({ page }) => {
  await page.route('**/*', async (route) => {
    if (route.request().resourceType() !== 'document') return route.fallback()
    const response = await route.fetch()
    return route.fulfill({ response, headers: { ...response.headers(), ...headers } })
  })
  const response = await page.goto('/privacy')
  expect(response!.headers()['x-frame-options']).toBe('DENY')

  await page.evaluate(async () => {
    const path = '/src/utilities/housePrint.ts'
    const { printPlan } = await import(/* @vite-ignore */ path)
    // the frame's own window is made at append time, so its print dialog is stubbed there
    const append = document.body.appendChild.bind(document.body)
    document.body.appendChild = <T extends Node>(node: T) => {
      append(node)
      if (node instanceof HTMLIFrameElement) {
        node.contentWindow!.print = () => (document.title = 'printed')
      }
      return node
    }
    printPlan({
      title: 'My home',
      subtitle: '',
      imageUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
      groups: [],
      labels: { furniture: 'Furniture', total: (n: number) => String(n), footer: '' },
    })
  })
  await expect(page.frameLocator('iframe').locator('h1')).toHaveText('My home')
  await expect(page).toHaveTitle('printed')
})

test('says how many pieces the furniture list has', async ({ page }) => {
  const piece = {
    catalogId: 'desk',
    name: 'Study desk',
    w: 1.2,
    d: 0.6,
    h: 0.75,
    category: 'Study',
    y: 4,
    rot: 0,
  }
  const draft = {
    version: 1,
    plan: 'HDB 5-room',
    custom: [],
    items: [
      { ...piece, uid: 'a', x: 2 },
      { ...piece, uid: 'b', x: 4 },
    ],
  }
  await signedOut(page)
  await page.addInitScript(
    (text) => localStorage.setItem('fndom-house-layout-v1', text),
    JSON.stringify(draft),
  )
  await page.goto('/')
  await expect(page.locator('.house-planner canvas')).toBeVisible()

  await page.getByRole('button', { name: 'More' }).click()
  await page.getByRole('button', { name: 'Print / PDF' }).click()
  await expect(page.frameLocator('iframe').locator('h2')).toHaveText('Furniture (2 pieces)')
})
