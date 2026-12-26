/** Shapes of the digital guestbook API and sockets — see qindom docs/guestbook-protocol.md. */
import type { AVATAR_PARTS, MOMENTS } from '@/constants/Guestbook'

export type HairStyle = (typeof AVATAR_PARTS.hair)[number]
export type TopStyle = (typeof AVATAR_PARTS.top)[number]
export type BottomStyle = (typeof AVATAR_PARTS.bottom)[number]
export type Accessory = (typeof AVATAR_PARTS.accessory)[number]

export interface GuestbookAvatar {
  hair: HairStyle
  top: TopStyle
  bottom: BottomStyle
  accessory: Accessory
  skinColor: string
  hairColor: string
  topColor: string
  bottomColor: string
}

export type GuestbookAction = 'up' | 'down' | 'left' | 'right' | 'say_hi' | 'say_greeting' | 'jump'

export type GuestbookMoment = (typeof MOMENTS)[number]
/** What the owner can ask of the wall: a moment, the evening lights, or stop. */
export type GuestbookCue = GuestbookMoment | 'lights' | 'stop'

export interface GuestbookState {
  title: string
  tableCount: number
  isOpen: boolean
  isPaused: boolean
}

export interface GuestbookPublicEvent extends GuestbookState {
  guestbookId: number
  maxMessagesPerGuest: number
}

export interface GuestbookGuest {
  id: number
  nickname: string
  avatar: GuestbookAvatar
}

export interface GuestbookOwnMessage {
  id: number
  publicText: string | null
  hasPrivateText: boolean
  createdAt: number
}

export interface GuestbookMe {
  guestbookId: number
  guest: GuestbookGuest
  event: GuestbookState
  messages: GuestbookOwnMessage[]
  messagesRemaining: number
}

export interface GuestbookWallMessage {
  id: number
  guestId: number
  publicText: string
  createdAt: number
}

export interface GuestbookWallSnapshot extends GuestbookState {
  guests: GuestbookGuest[]
  messages: GuestbookWallMessage[]
}

export type GuestbookWallServerMessage =
  | ({ type: 'snapshot' } & GuestbookWallSnapshot)
  | { type: 'guest_joined' | 'guest_updated'; guest: GuestbookGuest }
  | { type: 'guest_removed'; guestId: number }
  | { type: 'message_added'; message: GuestbookWallMessage }
  | { type: 'message_removed'; messageId: number }
  | ({ type: 'event_updated' } & GuestbookState)
  | { type: 'action'; guestId: number; action: GuestbookAction }
  | { type: 'cue'; cue: GuestbookCue }

export type GuestbookPhoneServerMessage =
  | { type: 'ready'; isPaused: boolean }
  | ({ type: 'event_updated' } & GuestbookState)
  | { type: 'cue'; cue: GuestbookCue }

/** One of the owner's guestbooks, as listed. */
export interface GuestbookSummary extends GuestbookState {
  id: number
  guestCount: number
  messageCount: number
  createdAt: number
}

export interface GuestbookAdminEvent extends GuestbookSummary {
  joinToken: string
  wallKey: string
}

export interface GuestbookAdminGuest extends GuestbookGuest {
  messageCount: number
  createdAt: number
}

export interface GuestbookAdminMessage {
  id: number
  guestId: number
  nickname: string
  publicText: string | null
  privateText: string | null
  isHidden: boolean
  createdAt: number
}
