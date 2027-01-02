import type { Page } from '@playwright/test'

/** Just enough backend for the public pages: nobody is signed in. */
export const signedOut = (page: Page) =>
  page.route('http://api.test.invalid/**', (route) => {
    const headers = {
      'access-control-allow-origin': new URL(page.url()).origin,
      'access-control-allow-credentials': 'true',
      'access-control-allow-headers': 'content-type, x-csrf-token',
    }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers })
    return route.fulfill({ headers, json: { data: { exist: false, roles: [] } } })
  })

/** Until what was asked for has been drawn: the scenes draw on the next frame. */
export const drawn = (page: Page) =>
  page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
