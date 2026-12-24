/** Fake guests for rehearsing the wall (`?demo`): no server involved. */
import type { GuestbookWallServerMessage, GuestbookAction } from '@/interfaces/Guestbook.model'
import { randomAvatar } from './avatar'
import { ENTRANCE_TABLE_NO } from './seat'

export interface DemoCopy {
  title: string
  names: string[]
  messages: string[]
}

const ACTIONS: GuestbookAction[] = ['up', 'down', 'left', 'right', 'say_hi', 'say_greeting']

export function createDemo(copy: DemoCopy, tableCount: number, random: () => number = Math.random) {
  const pick = <T>(list: T[]) => list[Math.floor(random() * list.length)]
  let nextGuestId = 1
  let nextMessageId = 1
  const guestIds: number[] = []

  const guest = (tableNo: number) => {
    const id = nextGuestId++
    guestIds.push(id)
    const name = copy.names[(id - 1) % copy.names.length]
    return { id, nickname: name, tableNo, avatar: randomAvatar(random) }
  }
  const message = (guestId: number) => ({
    id: nextMessageId++,
    guestId,
    publicText: pick(copy.messages),
    createdAt: Date.now(),
  })

  const guests = [
    ...Array.from({ length: tableCount * 4 }, (_, i) => guest((i % tableCount) + 1)),
    ...Array.from({ length: 6 }, () => guest(ENTRANCE_TABLE_NO)),
  ]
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
      if (roll < 0.03 && nextGuestId <= tableCount * 8) {
        // some arrive without a table
        return { type: 'guest_joined', guest: guest(Math.floor(random() * (tableCount + 1))) }
      }
      if (roll < 0.1) return { type: 'message_added', message: message(pick(guestIds)) }
      return { type: 'action', guestId: pick(guestIds), action: pick(ACTIONS) }
    },
  }
}
