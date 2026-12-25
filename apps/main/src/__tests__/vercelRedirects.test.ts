import { describe, it, expect } from 'vitest'
import config from '../../vercel.json'
// what the awense.com project reads while it still builds from the repo root
import rootConfig from '../../../../vercel.json'

const OLD_HOSTS = ['awense.com', 'www.awense.com', 'fndom-fe.vercel.app']

describe('vercel.json', () => {
  it('sends old guestbook links on every old host to the same path on the wedding site', () => {
    const rules = config.redirects.map((r) => `${r.has[0].value.eq}${r.source}`)
    for (const host of OLD_HOSTS) {
      for (const path of ['/g/:token', '/guestbook', '/guestbook/:path*']) {
        expect(rules).toContain(host + path)
      }
    }
    for (const rule of config.redirects) {
      // same path, and no #fragment of ours: the browser then keeps the wall link's #key
      expect(rule.destination).toBe(`https://wedding.awense.com${rule.source}`)
      expect(rule.permanent).toBe(false)
    }
  })

  it('never redirects on the wedding host, so it cannot loop', () => {
    for (const rule of config.redirects) {
      expect(rule.has).toHaveLength(1)
      // exact match, not a pattern that wedding.awense.com could also satisfy
      expect(rule.has[0]).toEqual({ type: 'host', value: { eq: expect.any(String) } })
      expect(OLD_HOSTS).toContain(rule.has[0].value.eq)
    }
  })

  it('keeps serving the app for every path', () => {
    expect(config.rewrites).toEqual([{ source: '/(.*)', destination: '/' }])
  })

  it('has the same redirects and rewrites in the root copy', () => {
    expect(rootConfig.redirects).toEqual(config.redirects)
    expect(rootConfig.rewrites).toEqual(config.rewrites)
  })

  it('builds the main app from the repo root', () => {
    expect(rootConfig.buildCommand).toBe('npm run build -w @fndom/main')
    expect(rootConfig.outputDirectory).toBe('apps/main/dist')
  })
})
