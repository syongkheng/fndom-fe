import { describe, expect, it } from 'vitest'
import en from '../en'
import zh from '../zh'

/** 'a.b.c' → the message, for every leaf. */
function flatten(tree: object, prefix = ''): [string, string][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string'
      ? [[`${prefix}${key}`, value] as [string, string]]
      : flatten(value as object, `${prefix}${key}.`),
  )
}
const placeholders = (message: string) => (message.match(/\{\w+\}/g) ?? []).sort()

describe('house translations', () => {
  const english = new Map(flatten(en))
  const chinese = new Map(flatten(zh))

  it('has the same keys in English and Chinese', () => {
    expect([...chinese.keys()].sort()).toEqual([...english.keys()].sort())
  })

  it('has the same placeholders in both', () => {
    for (const [key, message] of english) {
      expect(placeholders(chinese.get(key)!), key).toEqual(placeholders(message))
    }
  })

  it('leaves nothing empty', () => {
    for (const [key, message] of [...english, ...chinese]) expect(message.trim(), key).not.toBe('')
  })
})
