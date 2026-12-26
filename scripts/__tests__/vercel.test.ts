import { readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import config from '../../vercel.json'

type Rule = { source: string; destination: string; has?: { type: string; value: { eq: string } }[] }

const redirects: Rule[] = config.redirects
const rewrites: Rule[] = config.rewrites

/** Whether a rule applies, with Vercel's path syntax as far as this config uses it. */
function match(rule: Rule, host: string, path: string) {
  if (rule.has?.some((condition) => condition.value.eq !== host)) return null
  // ':name' is one path segment, ':name*' is all that is left (or nothing)
  const pattern = rule.source
    .replace(/\/:(\w+)\*/g, '(?:/(?<$1>.*))?')
    .replace(/:(\w+)/g, '(?<$1>[^/]+)')
  return new RegExp(`^${pattern}$`).exec(path)
}

/**
 * What a visitor gets: the address Vercel redirects to, else the page it serves. (A file in dist/,
 * such as a script or the favicon, is served before any rewrite.)
 */
function serve(host: string, path: string) {
  // trailingSlash: false makes Vercel send '/x/' to '/x' before anything else
  if (!config.trailingSlash && path.length > 1 && path.endsWith('/')) return path.slice(0, -1)

  for (const rule of redirects) {
    const found = match(rule, host, path)
    if (found) {
      return rule.destination.replace(/:(\w+)\*?/g, (_, name) => found.groups?.[name] ?? '')
    }
  }
  return rewrites.find((rule) => match(rule, host, path))?.destination
}

const OLD_HOSTS = ['awense.com', 'www.awense.com', 'fndom-fe.vercel.app']
const SUBDOMAINS = [
  'wedding.awense.com',
  'budget.awense.com',
  'house.awense.com',
  'admin.awense.com',
]
const GUESTBOOK_PATHS = ['/g/abc', '/guestbook', '/guestbook/wall', '/guestbook/5']
/** Pages that are now on budget.awense.com, and where each one went. */
const BUDGET_MOVES: Record<string, string> = {
  '/apple-pay': 'https://budget.awense.com/',
  '/ss-key': 'https://budget.awense.com/ss-key',
}
/** The planner and its share links are now on house.awense.com: each old address, and where it goes. */
const HOUSE_MOVES: Record<string, string> = {
  '/house': 'https://house.awense.com/',
  '/house/view/abc': 'https://house.awense.com/house/view/abc',
}
/** The owner's pages are now on admin.awense.com: each old address, and where it goes. */
const ADMIN_MOVES: Record<string, string> = {
  '/admin': 'https://admin.awense.com/users',
  '/admin/users': 'https://admin.awense.com/users',
  '/admin/tg-image': 'https://admin.awense.com/tg-image',
  '/admin/analytics-access': 'https://admin.awense.com/analytics-access',
  '/admin/telegram-log-subscriptions': 'https://admin.awense.com/telegram-log-subscriptions',
  '/analytics': 'https://admin.awense.com/analytics',
  '/analytics/fndom': 'https://admin.awense.com/analytics/fndom',
}
/** The redirect each moved page's rule should have; guestbook rules keep their own path. */
const DESTINATIONS: Record<string, string> = {
  ...BUDGET_MOVES,
  '/house': 'https://house.awense.com/',
  '/house/view/:token': 'https://house.awense.com/house/view/:token',
  ...ADMIN_MOVES,
  '/analytics/:systemKey': 'https://admin.awense.com/analytics/:systemKey',
}

describe('vercel.json', () => {
  it.each([
    ['awense.com', '/sites/main.html'],
    ['www.awense.com', '/sites/main.html'],
    ['fndom-fe.vercel.app', '/sites/main.html'],
    ['fndom-fe-git-some-branch.vercel.app', '/sites/main.html'],
    ['wedding.awense.com', '/sites/wedding.html'],
    ['budget.awense.com', '/sites/budget.html'],
    ['house.awense.com', '/sites/house.html'],
    ['admin.awense.com', '/sites/admin.html'],
  ])('serves %s the right site on every path', (host, page) => {
    for (const path of ['/', '/profile', '/privacy', '/no/such/page']) {
      expect(serve(host, path)).toBe(page)
    }
  })

  it('sends old guestbook links to the same path on the wedding site', () => {
    for (const host of OLD_HOSTS) {
      for (const path of GUESTBOOK_PATHS) {
        expect(serve(host, path)).toBe(`https://wedding.awense.com${path}`)
      }
    }
  })

  it('sends the old expense-tracking addresses to the budget site', () => {
    for (const host of OLD_HOSTS) {
      for (const [path, destination] of Object.entries(BUDGET_MOVES)) {
        expect(serve(host, path)).toBe(destination)
      }
    }
  })

  it('sends the old planner address and share links to the house site', () => {
    for (const host of OLD_HOSTS) {
      for (const [path, destination] of Object.entries(HOUSE_MOVES)) {
        expect(serve(host, path)).toBe(destination)
      }
    }
  })

  it('sends the old owner pages to the admin site', () => {
    for (const host of OLD_HOSTS) {
      for (const [path, destination] of Object.entries(ADMIN_MOVES)) {
        expect(serve(host, path)).toBe(destination)
      }
    }
  })

  it('drops a trailing slash first, so an old link ending in / still reaches its redirect', () => {
    for (const path of ['/house', '/apple-pay', '/ss-key', '/guestbook']) {
      expect(serve('awense.com', `${path}/`)).toBe(path)
    }
    expect(serve('awense.com', '/')).toBe('/sites/main.html')
  })

  it('redirects nothing on a subdomain, so it cannot loop', () => {
    const moved = [
      ...GUESTBOOK_PATHS,
      ...Object.keys(BUDGET_MOVES),
      ...Object.keys(HOUSE_MOVES),
      ...Object.keys(ADMIN_MOVES),
    ]
    for (const host of SUBDOMAINS) {
      for (const path of ['/', ...moved]) {
        expect(serve(host, path)).toMatch(/^\/sites\//)
      }
    }
  })

  it('limits every redirect to one of the old hosts, temporary, with no #fragment of its own', () => {
    for (const rule of config.redirects) {
      // exact match, not a pattern that a subdomain could also satisfy
      expect(rule.has).toEqual([{ type: 'host', value: { eq: expect.any(String) } }])
      expect(OLD_HOSTS).toContain(rule.has[0].value.eq)
      // no '#' of ours, so the browser keeps the wall link's #key
      expect(rule.destination).toBe(
        DESTINATIONS[rule.source] ?? `https://wedding.awense.com${rule.source}`,
      )
      expect(rule.permanent).toBe(false)
    }
  })

  it('has a way to every app, and a default for every other host', () => {
    const apps = readdirSync(fileURLToPath(new URL('../../apps', import.meta.url)), {
      withFileTypes: true,
    }).filter((entry) => entry.isDirectory())

    expect(new Set(rewrites.map((rule) => rule.destination))).toEqual(
      new Set(apps.map((app) => `/sites/${app.name}.html`)),
    )
    expect(rewrites.at(-1)).toEqual({ source: '/(.*)', destination: '/sites/main.html' })
  })

  it('lets no site be framed by anyone', () => {
    // one rule, on every path of every host
    expect(config.headers).toEqual([
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Frame-Options', value: 'DENY' },
        ],
      },
    ])
  })

  it('builds every app into the dist/ it publishes', () => {
    expect(config.buildCommand).toBe('npm run build')
    expect(config.outputDirectory).toBe('dist')
  })
})
