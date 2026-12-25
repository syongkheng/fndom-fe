import { describe, it, expect } from 'vitest'
import { isWeddingHost, IS_WEDDING } from '../Site'

describe('isWeddingHost', () => {
  it.each(['wedding.awense.com', 'wedding.localhost'])('%s is the wedding site', (host) => {
    expect(isWeddingHost(host)).toBe(true)
  })

  it.each([
    'awense.com',
    'www.awense.com',
    'localhost',
    'fndom-fe.vercel.app',
    'fndom-git-master.vercel.app',
    'mywedding.awense.com',
  ])('%s is the main site', (host) => {
    expect(isWeddingHost(host)).toBe(false)
  })

  it('can be chosen by VITE_SITE for local development', () => {
    expect(isWeddingHost('localhost', 'wedding')).toBe(true)
    expect(isWeddingHost('localhost', 'main')).toBe(false)
  })

  it('is the main site under test', () => {
    expect(IS_WEDDING).toBe(false)
  })
})
