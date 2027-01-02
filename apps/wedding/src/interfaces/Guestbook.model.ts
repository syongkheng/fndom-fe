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
/** What the owner can ask of the wall: a moment, the evening lights, stop, or the stage reset. */
export type GuestbookCue = GuestbookMoment | 'lights' | 'stop' | 'reset'
/** What a screen says it has played, for the replay: the lights as they were left. */
export type GuestbookPlayedCue = GuestbookMoment | 'lights_on' | 'lights_off' | 'stop' | 'reset'
/** Where the couple are: not walked in yet (or the stage was reset), on the stage, or gone home. */
export type GuestbookStage = 'away' | 'here' | 'gone'

/**
 * A message choice the owner picked: a ready-made one by id (`WISH_TEMPLATES`), or their own words in
 * English, Chinese or both, with an icon.
 */
export type GuestbookWish = { id: string } | { icon: string; en?: string; zh?: string }

export interface GuestbookState {
  title: string
  tableCount: number
  isOpen: boolean
  isPaused: boolean
  /** The owner's message choices, null for the standard ones; absent from a server without them. */
  wishes?: GuestbookWish[] | null
}

export interface GuestbookPublicEvent extends GuestbookState {
  guestbookId: number
  maxMessagesPerGuest: number
}

export interface GuestbookGuest {
  id: number
  /** '' for an extra the owner added; a guest's is never blank. */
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
  /** For the screen. */
  messagesRemaining: number
  /** Notes for the couple alone; absent from a server that counts them as messages. */
  secretNotesRemaining?: number
}

export interface GuestbookWallMessage {
  id: number
  guestId: number
  publicText: string
  createdAt: number
}

/**
 * A farewell as a phone's room view has it: none, or one playing with the guest still `in` the room
 * or already `out` of it.
 */
export type RoomFarewell = 'none' | 'in' | 'out'

export interface GuestbookWallSnapshot extends GuestbookState {
  guests: GuestbookGuest[]
  messages: GuestbookWallMessage[]
  /**
   * What screens have played in the last day, oldest first, `ago` in ms: a screen opened again finds
   * out from it where the day has got to. Absent from an older server.
   */
  recent?: { cue: GuestbookPlayedCue; ago: number }[]
  /** Those who have joined since the last farewell in `recent` began. Absent from an older server. */
  newcomers?: number[]
  /** The server's clock as it made this, to tell how long ago a message was. Absent from an older one. */
  now?: number
  /** It answers each report of what a screen has played with an `ack`. Absent from an older server. */
  acks?: boolean
}

/** What a guestbook keeps of its days, for playing one back to its owner. */
export interface GuestbookReplay {
  title: string
  tableCount: number
  /** Those still here, extras among them. */
  guests: (GuestbookGuest & { createdAt: number })[]
  /** What the screen may show: never a secret note. */
  messages: GuestbookWallMessage[]
  moments: { cue: GuestbookPlayedCue; catcherId: number | null; createdAt: number }[]
  /** This account may unlock the secret notes to show beside it. */
  isCouple?: boolean
}

/** A secret note the couple may show beside a replay. It never goes to the screen itself. */
export interface GuestbookReplayNote {
  id: number
  guestId: number
  nickname: string
  text: string
  /** It cannot be opened: `text` is ''. */
  unreadable?: boolean
  createdAt: number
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
  /** The server has dealt with the screen's report of this number: it need not be sent again. */
  | { type: 'ack'; id: number }
  /**
   * Start or stop saying where everyone is, for the phones that are watching; `lead` is false when
   * they are following another screen.
   */
  | { type: 'report'; on: boolean; lead?: boolean }

// ─── Room view: the big screen on a guest's phone ──────────────

/** `x` and `y` in ten-thousandths of the floor; the times are what is left of a wave and a hop. */
export type ScenePosition = [guestId: number, x: number, y: number, hiMs?: number, hopMs?: number]
/** `name` is '' between moments; `catcherId` is 0 when nobody is to catch anything. */
export type SceneMoment = [name: GuestbookMoment | '', elapsedMs: number, catcherId: number]
export type SceneNote = [messageId: number, greeting: 0 | 1, remainingMs: number]
/** `back` are those who have walked back in since everyone went home. */
export type SceneStage = [stage: GuestbookStage, back: number[]]
/** A note as a phone gets it, with the words. */
export type RoomNote = [
  messageId: number,
  guestId: number,
  text: string,
  greeting: 0 | 1,
  remainingMs: number,
]

/** What the wall says. */
export interface SceneFrame {
  type: 'scene'
  v: number
  full?: boolean
  /** How this screen's own switch stands; nothing else in the frame counts then. */
  off?: boolean
  size?: [width: number, height: number]
  p?: ScenePosition[]
  moment?: SceneMoment
  evening?: boolean
  notes?: SceneNote[]
  stage?: SceneStage
}

/** What a watching phone is told: everything when `full`, else only what changed. */
export interface RoomFrame {
  type: 'room'
  full?: boolean
  v: number
  size?: [width: number, height: number]
  guests?: GuestbookGuest[]
  p?: ScenePosition[]
  moment?: SceneMoment
  evening?: boolean
  notes?: RoomNote[]
  stage?: SceneStage
}

export type RoomMessage =
  | RoomFrame
  | { type: 'room_guest'; guest: GuestbookGuest }
  | { type: 'room_gone'; guestId: number }
  | { type: 'room_off' }

export type GuestbookPhoneServerMessage =
  | { type: 'ready'; isPaused: boolean }
  | ({ type: 'event_updated' } & GuestbookState)
  | { type: 'cue'; cue: GuestbookCue }
  | { type: 'hush' }
  | RoomMessage

/** One of the owner's guestbooks, as listed. */
export interface GuestbookSummary extends GuestbookState {
  id: number
  guestCount: number
  /** Characters the owner added, not part of `guestCount`; absent from a server without them. */
  extraCount?: number
  messageCount: number
  createdAt: number
  /** False where this account is the couple and someone else made it. */
  isCreator?: boolean
  /** The creator, or the couple once the creator has no account; absent from a server without it. */
  canDelete?: boolean
}

export interface GuestbookAdminEvent extends GuestbookSummary {
  joinToken: string
  wallKey: string
  /** This account's email is the couple's: it may unlock the secret notes. */
  isCouple: boolean
  /** Whole for the couple, masked for anyone else. */
  coupleEmail: string
  canChangeCoupleEmail: boolean
  /** A secret note has arrived at some time: changing the email then takes an unlock. */
  hasHadSecretNote: boolean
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
  /** Only while the couple have the notes unlocked. */
  privateText: string | null
  hasPrivateText: boolean
  /** Unlocked, but this one cannot be opened. */
  noteUnreadable?: boolean
  isHidden: boolean
  createdAt: number
}
