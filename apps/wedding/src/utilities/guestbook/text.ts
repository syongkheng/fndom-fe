import { EMAIL_REGEX } from '@shared/constants/Regex'

/** Lengths are counted in code points, as the server does: a Chinese character or most emoji count 1. */
export const textLength = (text: string): number => [...text].length

/** Blank or made only of invisible characters. */
export const isBlank = (text: string): boolean => !text.replace(/[\p{C}\p{Z}\s]/gu, '')

export const isEmail = (email: string): boolean => EMAIL_REGEX.test(email.trim())

/** However many blank lines someone left in a row, one is shown. */
export const tidyLines = (text: string): string => text.replace(/\n(?:[^\S\n]*\n)+/g, '\n\n')

/** Cuts to `maxWidth` and ends with "…", so a long name is never squashed. */
export function truncate(text: string, maxWidth: number, measure: (s: string) => number): string {
  if (measure(text) <= maxWidth) return text
  const chars = [...text]
  while (chars.length > 1 && measure(`${chars.join('').trimEnd()}…`) > maxWidth) chars.pop()
  return `${chars.join('').trimEnd()}…`
}

/** Wraps to `maxWidth`, breaking at spaces where possible and inside words (or CJK runs) otherwise. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = []
  let line = ''
  // words, runs of spaces, and single CJK characters (which may break anywhere)
  const tokens = text.match(
    /[\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]|\s+|[^\s\u2e80-\u9fff\uac00-\ud7af\uff00-\uffef]+/g,
  )
  const push = () => {
    if (line.trim()) lines.push(line.trim())
    line = ''
  }
  for (const token of tokens ?? []) {
    if (measure(line + token) <= maxWidth) {
      line += token
      continue
    }
    push()
    if (/^\s+$/.test(token)) continue
    if (measure(token) <= maxWidth) {
      line = token
      continue
    }
    for (const char of token) {
      if (line && measure(line + char) > maxWidth) push()
      line += char
    }
  }
  push()
  return lines
}
