// One Vercel project serves every site, so after the apps have built, their output is put together
// into one dist/:
//   dist/assets/<app>/…    each app's own bundles (build.assetsDir in packages/shared/vite.base.ts)
//   dist/sites/<app>.html  each app's page; vercel.json picks one by host name
//   dist/<file>            the shared public files (favicon, brand icons…), once
// There is deliberately no dist/index.html: Vercel serves a file before it tries a rewrite, so '/'
// would show that one page on every host.
//
// Usage: node scripts/assemble-dist.mjs [repo root]
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(process.argv[2] ?? fileURLToPath(new URL('..', import.meta.url)))
const appsDir = join(root, 'apps')
const publicDir = join(root, 'packages/shared/public')
const out = join(root, 'dist')

/** A folder's entries, without the hidden files an editor or Finder leaves behind. */
const list = (folder) => readdirSync(folder).filter((name) => !name.startsWith('.'))

function fail(message) {
  console.error(`assemble-dist: ${message}`)
  process.exit(1)
}

const apps = readdirSync(appsDir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)

// Check every build before touching dist/. Whatever is not copied would be missing from the live site
// without a word, so anything unexpected stops the deploy.
for (const app of apps) {
  const built = join(appsDir, app, 'dist')
  if (!existsSync(join(built, 'index.html'))) fail(`apps/${app} has not been built`)

  const extra = list(built).filter(
    (name) => !['index.html', 'assets', ...list(publicDir)].includes(name),
  )
  if (extra.length) fail(`apps/${app}/dist has ${extra.join(', ')}, which would not be published`)

  const folders = list(join(built, 'assets'))
  if (folders.join() !== app) {
    fail(`apps/${app}/dist/assets should hold only "${app}", found: ${folders.join(', ')}`)
  }
}

rmSync(out, { recursive: true, force: true })
mkdirSync(join(out, 'sites'), { recursive: true })
cpSync(publicDir, out, { recursive: true })
for (const app of apps) {
  const built = join(appsDir, app, 'dist')
  cpSync(join(built, 'assets'), join(out, 'assets'), { recursive: true })
  cpSync(join(built, 'index.html'), join(out, 'sites', `${app}.html`))
}
console.log(`assemble-dist: dist/ serves ${apps.join(', ')}`)
