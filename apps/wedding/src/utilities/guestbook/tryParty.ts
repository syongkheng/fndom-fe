/**
 * The landing page's "try it" demo: a room of pretend guests, the visitor's own character, and a
 * stand-in for the guest's phone. All of it lives in the browser: nothing is asked of any server and
 * nothing is stored. The room's clock and the phone's countdown both move only with `tick`, so that
 * pausing the screen pauses them together.
 */
import { nextTick, reactive } from 'vue'
import { BUBBLE_MS, GREET_COOLDOWN_MS, PUBLIC_TEXT_MAX_LENGTH } from '@/constants/Guestbook'
import type {
  GuestbookAction,
  GuestbookAvatar,
  GuestbookMe,
  GuestbookWallSnapshot,
} from '@/interfaces/Guestbook.model'
import type { GuestControls } from '@/stores/guestControls'
import { prefersStill } from './ambient'
import { createDemo, type DemoCopy } from './demo'
import { marks } from './moments'
import { PERSON } from './sprite'
import { WallModel } from './wallModel'
import { floorSpots, frontRow, noteSize, pixel, type WorldLayout } from './world'

export const TRY_TABLES = 6
export const TRY_GUESTS = 8
/**
 * How tall the big screen is drawn, whatever size it is shown at. At this height the ribbon with the
 * title stays clear of the couple, at any width.
 */
export const TRY_HEIGHT = 430

/** Who the visitor is, clear of the pretend guests' numbers. */
export const TRY_GUEST_ID = 100
/** As many as a real guest has. */
const WISHES_ALLOWED = 3
/** Wishes already up as it opens. */
const WISHES_UP = 2
/** Something happens in the room this often. */
const ACTION_MS = 500
/** They only walk, wave and jump, so that the visitor's own wish stands out. */
const ACTIONS: GuestbookAction[] = ['up', 'down', 'left', 'right', 'say_hi', 'jump']

/** Which of the guest's screens the demo phone shows. */
export type PhonePage = 'play' | 'wish' | 'look'

/**
 * Where guests stand in the demo. Its room is small, and someone may walk to the front of it and write
 * all a wish can hold: guests keep low enough for that note to go between them and the couple.
 */
export function tryFloor(layout: WorldLayout) {
  const font = noteSize(layout)
  // Chinese takes the most room, each character as wide as the type is tall (measures: render.ts)
  const widest = Math.min(font * 26, layout.width * 0.6)
  const lines = Math.ceil((PUBLIC_TEXT_MAX_LENGTH * font) / widest)
  const note = font * (1.2 * lines + 0.9) + 8
  const couple = marks(layout).home.y * pixel(layout)
  const feet = couple + note + PERSON.tall * layout.scale
  const front = Math.max(frontRow(layout), (feet - layout.floor.y) / layout.floor.height)
  return { front, spots: floorSpots(layout).filter(({ y }) => y >= front) }
}

export function createTryParty(
  copy: DemoCopy,
  /** What the visitor's character is called. */
  you: string,
  avatar: GuestbookAvatar,
  { random = Math.random, still = prefersStill() } = {},
) {
  const model = new WallModel()
  const snapshot = createDemo(copy, TRY_TABLES, random, TRY_GUESTS).snapshot as {
    type: 'snapshot'
  } & GuestbookWallSnapshot
  model.apply({ ...snapshot, messages: [] })
  // the demo's messages are picked at random: the first ones up are never the same one twice
  snapshot.messages.slice(0, WISHES_UP).forEach((message, i) => {
    model.apply({ type: 'message_added', message: { ...message, publicText: copy.messages[i]! } })
  })
  // after the others, so that they walk in under the arch, with the gold arrow over them
  const guest = { id: TRY_GUEST_ID, nickname: you, avatar: { ...avatar } }
  model.apply({ type: 'guest_joined', guest })

  let greetMs = 0
  let keptMs = 0
  let sinceAction = 0
  let messageId = 1000

  const controls: GuestControls = reactive({
    me: {
      guestbookId: 0,
      guest: { ...guest },
      event: { title: copy.title, tableCount: TRY_TABLES, isOpen: true, isPaused: false },
      messages: [],
      messagesRemaining: WISHES_ALLOWED,
    } as GuestbookMe,
    connection: 'open',
    greetWait: 0,
    outcome: null,
    drafts: { own: '', secret: '' },
    sending: false,
    act,
    sendMessage,
  })
  const mine = () => controls.me!

  function showWait() {
    controls.greetWait = Math.ceil(greetMs / 1000)
  }

  function holdGreeting(ms: number) {
    greetMs = Math.max(greetMs, ms)
    showWait()
  }

  function settle(outcome: GuestControls['outcome']) {
    keptMs = outcome === 'kept' ? BUBBLE_MS : 0
    controls.outcome = outcome
  }

  function act(action: GuestbookAction) {
    model.apply({ type: 'action', guestId: TRY_GUEST_ID, action })
    if (action !== 'say_greeting') return
    holdGreeting(GREET_COOLDOWN_MS)
    settle(null)
  }

  async function sendMessage(text: string, isSecret: boolean): Promise<boolean> {
    if (controls.sending) return false
    controls.sending = true
    // said anew each time: the wish form closes when this changes
    settle(null)
    await nextTick()
    const id = messageId++
    const createdAt = Date.now()
    mine().messages.push({
      id,
      publicText: isSecret ? null : text,
      hasPrivateText: isSecret,
      createdAt,
    })
    mine().messagesRemaining--
    if (!isSecret) {
      const message = { id, guestId: TRY_GUEST_ID, publicText: text, createdAt }
      model.apply({ type: 'message_added', message })
      holdGreeting(BUBBLE_MS)
    }
    settle(isSecret ? 'kept' : 'shown')
    controls.sending = false
    return true
  }

  /** Someone in the room does something. */
  function stir() {
    const { id } = snapshot.guests[Math.floor(random() * snapshot.guests.length)]
    const action = ACTIONS[Math.floor(random() * ACTIONS.length)]
    model.apply({ type: 'action', guestId: id, action })
    // the gold arrow is how the visitor finds themselves: nobody else is given one
    model.actors.get(id)!.pointRemaining = 0
  }

  return {
    model,
    controls,
    /** Everything the screen may write, for its fonts to be fetched. */
    words: [copy.title, you, ...copy.names, ...copy.messages],
    tick(elapsedMs: number) {
      model.tick(elapsedMs)
      sinceAction += elapsedMs
      if (!still && sinceAction >= ACTION_MS) {
        sinceAction = 0
        stir()
      }
      if (greetMs > 0) {
        greetMs = Math.max(0, greetMs - elapsedMs)
        showWait()
      }
      if (keptMs > 0 && (keptMs -= elapsedMs) <= 0) settle(null)
    },
    /** The visitor picked another character. */
    dress(look: GuestbookAvatar) {
      mine().guest.avatar = { ...look }
      model.apply({ type: 'guest_updated', guest: { ...guest, avatar: { ...look } } })
    },
  }
}

export type TryParty = ReturnType<typeof createTryParty>
