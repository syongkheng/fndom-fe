/** What a guest's phone screens work from: their store, or a stand-in kept in the browser. */
import { inject, type InjectionKey } from 'vue'
import { useGuestbookGuestStore } from './guestbookGuest'

export type GuestControls = Pick<
  ReturnType<typeof useGuestbookGuestStore>,
  'me' | 'connection' | 'greetWait' | 'outcome' | 'drafts' | 'sending' | 'act' | 'sendMessage'
>

/** Provided only by the landing page's demo; the live pages provide nothing. */
export const GUEST_CONTROLS: InjectionKey<GuestControls> = Symbol('guestControls')

export const useGuestControls = (): GuestControls =>
  inject(GUEST_CONTROLS, () => useGuestbookGuestStore(), true)
