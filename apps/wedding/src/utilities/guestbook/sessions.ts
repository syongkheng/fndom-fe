import { StorageKey, StorageUtils } from '@shared/utilities/StorageUtils'

/** A phone's place in one guestbook. */
export interface GuestSession {
  guestToken: string
  /** The link it was used with, so that a rescan finds it without asking the server which guestbook. */
  joinToken: string
}

/** Keyed by guestbook id, so one phone can join several. Read fresh each time: other tabs write it too. */
const readAll = () =>
  StorageUtils.get<Record<string, GuestSession>>(StorageKey.GUESTBOOK_SESSIONS) ?? {}

export const readSession = (guestbookId: number): GuestSession | null =>
  readAll()[guestbookId] ?? null

export function findSession(joinToken: string): (GuestSession & { guestbookId: number }) | null {
  const found = Object.entries(readAll()).find(([, s]) => s.joinToken === joinToken)
  return found ? { ...found[1], guestbookId: Number(found[0]) } : null
}

export function saveSession(guestbookId: number, session: GuestSession): void {
  StorageUtils.set(StorageKey.GUESTBOOK_SESSIONS, { ...readAll(), [guestbookId]: session })
}

export function removeSession(guestbookId: number): void {
  const all = readAll()
  delete all[guestbookId]
  StorageUtils.set(StorageKey.GUESTBOOK_SESSIONS, all)
}
