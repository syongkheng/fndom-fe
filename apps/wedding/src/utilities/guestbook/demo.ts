/** Fake guests for rehearsing the wall (`?demo`): no server involved. */
import type { GuestbookWallServerMessage, GuestbookAction } from '@/interfaces/Guestbook.model'
import { character, type Who } from './cast'

const MAX_GUESTS = 500

export interface DemoCopy {
  title: string
  names: string[]
  messages: string[]
}

/** Who goes by each of the demo's names, in the order the locale files list them. */
const NAMED: Who[] = [
  'grandmother',
  'boy',
  'girl',
  'man',
  'woman',
  'boy',
  'girl',
  'man',
  'woman',
  'grandfather',
]

const ACTIONS: GuestbookAction[] = ['up', 'down', 'left', 'right', 'say_hi', 'say_greeting', 'jump']

export function createDemo(
  copy: DemoCopy,
  tableCount: number,
  random: () => number = Math.random,
  guestCount = tableCount * 4 + 6,
) {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]
  let nextGuestId = 1
  let nextMessageId = 1
  const guestIds: number[] = []

  const guest = () => {
    const id = nextGuestId++
    guestIds.push(id)
    const name = (id - 1) % copy.names.length
    const avatar = character(NAMED[name % NAMED.length], random)
    return { id, nickname: copy.names[name], avatar }
  }
  const message = (guestId: number) => ({
    id: nextMessageId++,
    guestId,
    publicText: pick(copy.messages),
    createdAt: Date.now(),
  })

  const guests = Array.from({ length: guestCount }, guest)
  const snapshot: GuestbookWallServerMessage = {
    type: 'snapshot',
    title: copy.title,
    tableCount,
    isOpen: true,
    isPaused: false,
    guests,
    messages: guests.filter((_, i) => i % 3 === 0).map((g) => message(g.id)),
  }

  return {
    snapshot,
    /** One thing that happens at the party. */
    next(): GuestbookWallServerMessage {
      const roll = random()
      if (roll < 0.03 && nextGuestId <= Math.min(MAX_GUESTS, guestCount + tableCount * 4)) {
        return { type: 'guest_joined', guest: guest() }
      }
      if (roll < 0.1) return { type: 'message_added', message: message(pick(guestIds)) }
      return { type: 'action', guestId: pick(guestIds), action: pick(ACTIONS) }
    },
  }
}
