import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

const SCRIPT = fileURLToPath(new URL('../assemble-dist.mjs', import.meta.url))

let root: string

function put(file: string) {
  mkdirSync(dirname(join(root, file)), { recursive: true })
  writeFileSync(join(root, file), file)
}

/** Runs the script on the fake repo; returns what it complained about, if it failed. */
function assemble(): string {
  try {
    execFileSync(process.execPath, [SCRIPT, root], { stdio: 'pipe' })
    return ''
  } catch (error) {
    return String((error as { stderr: Buffer }).stderr)
  }
}

const published = () =>
  readdirSync(join(root, 'dist'), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(join(root, 'dist/').length))
    .sort()

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'assemble-dist-'))
  put('packages/shared/public/favicon.ico')
  for (const app of ['main', 'wedding']) {
    put(`apps/${app}/dist/index.html`)
    put(`apps/${app}/dist/favicon.ico`)
    put(`apps/${app}/dist/assets/${app}/index.js`)
  }
})

afterEach(() => rmSync(root, { recursive: true, force: true }))

describe('assemble-dist', () => {
  it('puts every app into one dist/ with no index.html of its own', () => {
    put('dist/index.html') // left over from an earlier build

    expect(assemble()).toBe('')
    expect(published()).toEqual([
      'assets/main/index.js',
      'assets/wedding/index.js',
      'favicon.ico',
      'sites/main.html',
      'sites/wedding.html',
    ])
  })

  it.each([
    ['an app was not built', () => rmSync(join(root, 'apps/wedding/dist'), { recursive: true })],
    ['an app put bundles outside its own folder', () => put('apps/wedding/dist/assets/index.js')],
    ['a build has a file that would not be published', () => put('apps/main/dist/robots.txt')],
  ])('stops when %s', (_, spoil) => {
    spoil()

    expect(assemble()).toContain('assemble-dist:')
    expect(existsSync(join(root, 'dist'))).toBe(false)
  })
})
