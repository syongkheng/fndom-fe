/** Without a table number, the guest picks their table. */
export const joinLink = (origin: string, joinToken: string, tableNo?: number): string =>
  `${origin}/g/${joinToken}${tableNo ? `?t=${tableNo}` : ''}`

/** The key sits in the fragment, which browsers never send to a server. */
export const wallLink = (origin: string, wallKey: string): string =>
  `${origin}/guestbook/wall#${wallKey}`

export function parseTableParam(value: unknown, tableCount: number): number | null {
  const n = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : NaN
  return n >= 1 && n <= tableCount ? n : null
}
