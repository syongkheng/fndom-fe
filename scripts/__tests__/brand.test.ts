import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Each app carries its own icons. A /brand address with no file behind it answers with a page and
// a 200, so a wrong one would go unnoticed on the live site.

const root = fileURLToPath(new URL('../..', import.meta.url))
const publicDir = `${root}packages/shared/public`
const apps = readdirSync(`${root}apps`, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)

const read = (path: string) => readFileSync(`${root}${path}`, 'utf8')

/** The host each app's share image is fetched from. admin has no share tags. */
const hosts: Record<string, string> = {
  main: 'awense.com',
  house: 'house.awense.com',
  wedding: 'wedding.awense.com',
  budget: 'budget.awense.com',
}

describe.each(apps)('the %s site’s branding', (app) => {
  const html = read(`apps/${app}/index.html`)
  const icons = [...html.matchAll(/<link rel="(icon|apple-touch-icon)" href="([^"]*)"/g)]

  it('links one tab icon and one touch icon, from its own folder', () => {
    expect(icons.map(([, rel, href]) => [rel, href])).toEqual([
      ['icon', `/brand/${app}/favicon.ico`],
      ['apple-touch-icon', `/brand/${app}/apple-touch-icon.png`],
    ])
  })

  it('has every icon the page and the header ask for', () => {
    for (const file of ['favicon.ico', 'apple-touch-icon.png', 'favicon.svg']) {
      expect(existsSync(`${publicDir}/brand/${app}/${file}`), file).toBe(true)
    }
  })

  it('names its own folder in its site config', () => {
    expect(read(`apps/${app}/src/site.ts`)).toContain(`brand: '${app}',`)
  })

  it('shares its own image, on its own host', () => {
    const image = html.match(/property="og:image" content="([^"]*)"/)?.[1]
    if (!hosts[app]) return expect(image).toBeUndefined()

    const path = `/brand/${app}/${app === 'main' ? 'og.png' : 'icon-512.png'}`
    expect(image).toBe(`https://${hosts[app]}${path}`)
    expect(existsSync(`${publicDir}${path}`)).toBe(true)
  })
})

it('gives the browsers that ask for /favicon.ico the main site’s', () => {
  expect(readFileSync(`${publicDir}/favicon.ico`)).toEqual(
    readFileSync(`${publicDir}/brand/main/favicon.ico`),
  )
})
