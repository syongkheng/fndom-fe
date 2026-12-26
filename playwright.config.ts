import { defineConfig, devices } from '@playwright/test'

// Browser tests run against a local dev server per site, each on its own port, with a placeholder API
// address. The specs of a site are in e2e/<site>.
const sites = [
  { name: 'main', port: 4174 },
  { name: 'wedding', port: 4175 },
  { name: 'budget', port: 4176 },
  { name: 'house', port: 4177 },
  { name: 'admin', port: 4178 },
]

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    serviceWorkers: 'block',
  },
  projects: sites.map(({ name, port }) => ({
    name,
    testDir: `e2e/${name}`,
    use: { ...devices['Desktop Chrome'], baseURL: `http://localhost:${port}` },
  })),
  webServer: sites.map(({ name, port }) => ({
    command: `npx vite --port ${port} --strictPort`,
    cwd: `apps/${name}`,
    url: `http://localhost:${port}`,
    timeout: 120_000,
    reuseExistingServer: false,
    env: { VITE_SERVER_BASE_URL: 'http://api.test.invalid' },
  })),
})
