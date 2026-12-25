import { basename } from 'node:path'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueJsx from '@vitejs/plugin-vue-jsx'
import vueDevTools from 'vite-plugin-vue-devtools'

const here = (path: string) => fileURLToPath(new URL(path, import.meta.url))

/** The .env files stay at the repo root, shared by the apps. */
const repoRoot = here('../../')

/**
 * The Vite setup the apps share. `appUrl` is the app's own vite.config.ts (its import.meta.url);
 * `manualChunks` names the libraries that app ships, so an app never pulls in another's.
 */
export function appConfig(appUrl: string, manualChunks: Record<string, string[]>) {
  // the app's folder name ('main', 'wedding'): see build.assetsDir
  const app = basename(fileURLToPath(new URL('.', appUrl)))

  return defineConfig(({ command, mode }) => {
    // Without it the site builds but cannot reach the API, so stop the deploy here.
    if (command === 'build' && !loadEnv(mode, repoRoot).VITE_SERVER_BASE_URL) {
      throw new Error(
        'VITE_SERVER_BASE_URL is empty. Set it in the shell, in the Vercel project’s environment variables, or in an env file at the repo root.',
      )
    }

    return {
      plugins: [vue(), vueJsx(), vueDevTools()],
      resolve: {
        alias: {
          '@': fileURLToPath(new URL('./src', appUrl)),
          '@shared': here('./src'),
        },
        // one copy of each, whichever folder the import comes from
        dedupe: ['vue', 'vue-router', 'pinia', 'vue-i18n', 'element-plus'],
      },
      envDir: repoRoot,
      publicDir: here('./public'),
      build: {
        // one folder per app, so the builds can share one dist/ (scripts/assemble-dist.mjs)
        assetsDir: `assets/${app}`,
        chunkSizeWarningLimit: 1000,
        rollupOptions: { output: { manualChunks } },
      },
    }
  })
}
