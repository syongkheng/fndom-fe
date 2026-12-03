import { test as base, expect } from '@playwright/test'

// Import `test` from here, not from @playwright/test: it blocks every request that is not to the test's own
// server, so a test can never reach a real API, not even a backend running on this computer.
// Stub the calls a test needs with page.route().
export const test = base.extend({
  page: async ({ page, baseURL }, provide) => {
    const { origin } = new URL(baseURL!)
    await page.route(
      (url) => url.origin !== origin,
      (route) => route.abort(),
    )
    await provide(page)
  },
})
export { expect }
