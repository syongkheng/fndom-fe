import { defineConfig, devices } from '@playwright/test'

// Browser tests run against a local dev server on their own port, with a placeholder API address.
const PORT = 4174

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    serviceWorkers: 'block',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `npx vite --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}`,
    timeout: 120_000,
    reuseExistingServer: false,
    env: { VITE_SERVER_BASE_URL: 'http://api.test.invalid' },
  },
})
