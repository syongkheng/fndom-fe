/** What a guest's phone screens work from: their store, or a stand-in kept in the browser. */
import { inject, type InjectionKey } from 'vue'
import type { RoomMessage } from '@/interfaces/Guestbook.model'
import { useGuestbookGuestStore } from './guestbookGuest'

/** The big screen as it is now, for the phone's view of it. */
export interface RoomFeed {
  /** Ask for it, or stop: kept to across a dropped connection. */
  watch(on: boolean): void
  /** Hear what arrives; the answer stops listening. */
  listen(listener: (message: RoomMessage) => void): () => void
}

export type GuestControls = Pick<
  ReturnType<typeof useGuestbookGuestStore>,
  | 'me'
  | 'connection'
  | 'greetWait'
  | 'moment'
  | 'outcome'
  | 'drafts'
  | 'sending'
  | 'act'
  | 'sendMessage'
> & {
  /** Only a real guest's phone can show the room. */
  room?: RoomFeed
}

/** Provided only by the landing page's demo; the live pages provide nothing. */
export const GUEST_CONTROLS: InjectionKey<GuestControls> = Symbol('guestControls')

export const useGuestControls = (): GuestControls =>
  inject(GUEST_CONTROLS, () => useGuestbookGuestStore(), true)
