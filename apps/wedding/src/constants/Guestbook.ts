/** Keep in sync with qindom src/guestbook/Guestbook.constants.ts and docs/guestbook-protocol.md. */
export const AVATAR_PARTS = {
  hair: ['short', 'long', 'bob', 'bun', 'ponytail', 'curly', 'spiky', 'bald'],
  top: ['tshirt', 'shirt', 'suit', 'dress', 'hoodie'],
  bottom: ['trousers', 'shorts', 'skirt'],
  accessory: ['none', 'glasses', 'cap', 'flower', 'bowtie'],
} as const

/** Curated colours; selfie averages are snapped to these, but for white hair (see `selfie.ts`). */
export const SKIN_PALETTE = ['#fbe0cc', '#f1c7a3', '#dfa779', '#c4895a', '#9a6440', '#6e4430']
export const HAIR_PALETTE = [
  '#1c1716',
  '#3b2a20',
  '#6b4630',
  '#a5693c',
  '#d9ac62',
  '#8b8a8c',
  '#b4452f',
  '#3f4f8f',
  '#e6e2de',
]
export const CLOTHES_PALETTE = [
  '#f4f1ea',
  '#2a2a33',
  '#7a7f8c',
  '#c0392b',
  '#e98fa6',
  '#e0902f',
  '#e8c547',
  '#4a8c5c',
  '#3f8ea3',
  '#3b5ba9',
  '#7a55a3',
  '#8b5e3c',
]

/** Ready-made wishes, by the icon beside each; the words are in the locale files. */
export const WISHES = ['congrats', 'ever', 'love', 'lovely', 'cheers', 'best'] as const

export const NICKNAME_MAX_LENGTH = 20
export const PUBLIC_TEXT_MAX_LENGTH = 100
export const PRIVATE_TEXT_MAX_LENGTH = 500
export const TITLE_MAX_LENGTH = 100
export const MAX_TABLE_COUNT = 50
/** Characters the owner may add for atmosphere. Keep in sync with qindom's MAX_EXTRAS. */
export const MAX_EXTRAS = 40

export const CLOSE_REPLACED = 4000
export const CLOSE_UNAUTHORISED = 4401

/** How long a speech bubble stays on the wall, and how soon a greeting may be repeated: the phone mirrors both. */
export const BUBBLE_MS = 10_000
export const GREET_COOLDOWN_MS = 15_000
export const HI_MS = 2500
/** One hop, on the wall and on the phone. */
export const HOP_MS = 600

/**
 * The wedding moments the owner can play on the wall, in the order of the day. Keep in sync with
 * qindom's GUESTBOOK_CUES (these, then 'lights' and 'stop').
 */
export const MOMENTS = [
  'march',
  'rings',
  'kiss',
  'toast',
  'cake',
  'dance',
  'bouquet',
  'photo',
  'finale',
] as const

/** How long each plays; the phone says what is on for as long. */
export const MOMENT_MS: Record<(typeof MOMENTS)[number], number> = {
  march: 18_000,
  rings: 9000,
  kiss: 6000,
  toast: 10_000,
  cake: 11_000,
  dance: 18_000,
  bouquet: 9000,
  photo: 11_000,
  finale: 22_000,
}
