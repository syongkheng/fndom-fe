import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vitest/config'
import vue from '@vitejs/plugin-vue'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/** One project per workspace, each with the aliases its build has ('@' is the app's own src). */
const project = (name: string, folder: string, alias: Record<string, string> = {}) => ({
  extends: true as const,
  resolve: { alias },
  test: { name, include: [`${folder}/src/**/__tests__/**/*.test.ts`] },
})

// Test-only config: kept separate from the apps' vite.config.ts so the devtools plugin
// isn't loaded under vitest.
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: { '@shared': here('./packages/shared/src') },
  },
  // as in the apps' builds: a root path such as '/marker-icon.png' resolves against this
  publicDir: here('./packages/shared/public'),
  // Don't load the project's .env files under test; components only need a
  // placeholder base URL.
  envDir: here('./node_modules/.vitest-no-env'),
  test: {
    environment: 'jsdom',
    env: { VITE_SERVER_BASE_URL: 'http://api.test.invalid' },
    setupFiles: ['./vitest.setup.ts'],
    css: false,
    server: { deps: { inline: ['element-plus'] } },
    projects: [
      project('main', 'apps/main', { '@': here('./apps/main/src') }),
      project('house', 'apps/house', { '@': here('./apps/house/src') }),
      project('wedding', 'apps/wedding', { '@': here('./apps/wedding/src') }),
      project('budget', 'apps/budget', { '@': here('./apps/budget/src') }),
      project('admin', 'apps/admin', { '@': here('./apps/admin/src') }),
      project('shared', 'packages/shared'),
      // the deploy setup, vercel.json and the script that assembles dist/: plain Node, no app config
      { test: { name: 'repo', environment: 'node', include: ['scripts/__tests__/**/*.test.ts'] } },
    ],
  },
})
