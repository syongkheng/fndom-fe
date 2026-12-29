/**
 * A day of a guestbook played back on the screen: what was there before it began, and what happened
 * in it, at the replay's own pace. No DOM in here.
 */
import { BUBBLE_MS, MOMENT_MS, MOMENTS } from '@/constants/Guestbook'
import type {
  GuestbookGuest,
  GuestbookMoment,
  GuestbookPlayedCue,
  GuestbookReplay,
  GuestbookReplayNote,
  GuestbookWallMessage,
  GuestbookWallServerMessage,
} from '@/interfaces/Guestbook.model'
import { dayOf } from './day'
import { isExtra, type WallModel } from './wallModel'

export { dayOf }

/** A quiet stretch takes no longer than this to sit through. */
export const QUIET_MS = 3000
export const BETWEEN_MESSAGES_MS = 3500
export const BETWEEN_ARRIVALS_MS = 400
/** A look at the room before anything happens. */
const LEAD_MS = 1500
/** For the last to walk in, and for what is up at the end to be read. */
const TAIL_MS = 6000
/** The model moves on in steps no longer than this, however fast the replay goes. */
const STEP_MS = 100

export interface ReplayDay {
  day: string
  /** The first arrival or message of it. */
  from: number
  /** How many arrivals and messages it had. */
  count: number
}

/** The days on which a guest arrived or wrote, in order. */
export function replayDays({ guests, messages }: GuestbookReplay): ReplayDay[] {
  const days = new Map<string, ReplayDay>()
  const times = [...guests.filter((g) => !isExtra(g)), ...messages].map((one) => one.createdAt)
  for (const time of times.sort((a, b) => a - b)) {
    const day = dayOf(time)
    const known = days.get(day)
    if (known) known.count++
    else days.set(day, { day, from: time, count: 1 })
  }
  return [...days.values()]
}

/** The day with the most going on; of two alike, the later. */
export const busiestDay = (days: ReplayDay[]): string =>
  days.reduce((best, day) => (day.count >= best.count ? day : best)).day

type Happening =
  | { kind: 'join'; time: number; guest: GuestbookGuest }
  | { kind: 'message'; time: number; message: GuestbookWallMessage }
  | { kind: 'moment'; time: number; cue: GuestbookPlayedCue; catcherId: number | null }

/** Something that happened, and how far into the replay it happens again. */
export type ReplayEvent = Happening & { at: number }

export interface Timeline {
  /** The day it plays. */
  day: string
  /** What the screen showed before the day began. */
  snapshot: GuestbookWallServerMessage
  events: ReplayEvent[]
  duration: number
}

const isMoment = (cue: string): cue is GuestbookMoment =>
  (MOMENTS as readonly string[]).includes(cue)

/** Quiet stretches are cut short, but never a moment; and arrivals and messages come one by one. */
function paced(happenings: Happening[]): { events: ReplayEvent[]; duration: number } {
  const events: ReplayEvent[] = []
  let at = 0
  let message = -Infinity
  let arrival = -Infinity
  let moment: { at: number; time: number; length: number } | null = null
  for (const one of happenings) {
    const last = events.at(-1)
    let next = last ? at + Math.min(one.time - last.time, QUIET_MS) : LEAD_MS
    // what happened during a moment happens as far into it again; what came after waits for its end
    if (moment) next = Math.max(next, moment.at + Math.min(one.time - moment.time, moment.length))
    if (one.kind === 'message') next = message = Math.max(next, message + BETWEEN_MESSAGES_MS)
    if (one.kind === 'join') next = arrival = Math.max(next, arrival + BETWEEN_ARRIVALS_MS)
    at = next
    if (one.kind === 'moment') {
      if (isMoment(one.cue)) moment = { at, time: one.time, length: MOMENT_MS[one.cue] }
      else if (one.cue === 'stop' || one.cue === 'reset') moment = null
    }
    events.push({ ...one, at })
  }
  const played = moment ? moment.at + moment.length + 2000 : 0
  return { events, duration: Math.max(at + TAIL_MS, message + BUBBLE_MS, played) }
}

export function buildTimeline(replay: GuestbookReplay, day: string): Timeline {
  const before = (time: number) => dayOf(time) < day
  const during = (time: number) => dayOf(time) === day
  // extras were set out for the day, whenever that was
  const here = replay.guests.filter((g) => isExtra(g) || before(g.createdAt))
  const joins: Happening[] = replay.guests
    .filter((g) => !isExtra(g) && during(g.createdAt))
    .map(({ createdAt, ...guest }) => ({ kind: 'join', time: createdAt, guest }))
  const messages: Happening[] = replay.messages
    .filter((m) => during(m.createdAt))
    .map((message) => ({ kind: 'message', time: message.createdAt, message }))
  const played = replay.moments.filter((m) => during(m.createdAt))
  // what was tried out before anyone was there and then reset is left out; whatever else was played
  // stands, or an early march-in would be missing and the couple with it
  const first = Math.min(...joins.map((j) => j.time), ...messages.map((m) => m.time))
  const rehearsed = Math.max(
    ...played.filter((m) => m.cue === 'reset' && m.createdAt < first).map((m) => m.createdAt),
  )
  const moments: Happening[] = played
    // the lights are not put out by a reset
    .filter((m) => m.createdAt > rehearsed || m.cue.startsWith('lights'))
    .map((m) => ({ kind: 'moment', time: m.createdAt, cue: m.cue, catcherId: m.catcherId }))
  // of two at once, a guest is there before they speak
  const happenings = [...joins, ...messages, ...moments].sort((a, b) => a.time - b.time)
  return {
    day,
    snapshot: {
      type: 'snapshot',
      title: replay.title,
      tableCount: replay.tableCount,
      isOpen: true,
      isPaused: false,
      guests: here.map(({ createdAt: _, ...guest }) => guest),
      messages: replay.messages.filter((m) => before(m.createdAt)),
    },
    ...paced(happenings),
  }
}

/** The moments the day played, earliest first: what a replay can be taken to by name. */
export const momentsOf = ({ events }: Timeline) =>
  events.flatMap((event) =>
    event.kind === 'moment' && isMoment(event.cue)
      ? [{ cue: event.cue, at: event.at, time: event.time }]
      : [],
  )

/** When in the day `position` of the replay is. */
export function timeAt({ events }: Timeline, position: number): number {
  let i = 0
  while (i + 1 < events.length && events[i + 1]!.at <= position) i++
  const { at, time } = events[i]!
  const passed = time + (position - at)
  const next = events[i + 1]
  return next ? Math.min(passed, next.time) : passed
}

/** The secret notes written on a day, oldest first. */
export const notesOfDay = (notes: readonly GuestbookReplayNote[], day: string) =>
  notes.filter((note) => dayOf(note.createdAt) === day).sort((a, b) => a.createdAt - b.createdAt)

/**
 * How many of a day's notes, oldest first, are out `position` into its replay: each once the replay's clock
 * reaches when it was written, and every one once the replay is over. The notes have no part in its pacing.
 */
export function notesOut(
  notes: readonly GuestbookReplayNote[],
  timeline: Timeline,
  position: number,
  over: boolean,
): number {
  if (over) return notes.length
  const now = timeAt(timeline, position)
  return notes.filter((note) => note.createdAt <= now).length
}

/** What a screen is told and shown from, where there is no server: see `WallView`. */
export interface WallSource {
  /** Begins on a new model: hands over the picture from before the day. */
  start(model: WallModel, receive: (message: GuestbookWallServerMessage) => void): void
  /**
   * `ms` of the screen's time pass. Answers the time to draw the picture for. `renew` hands `start` a
   * new model, for a replay taken back.
   */
  advance(ms: number, renew: () => void): number
}

/** Plays a timeline into a model, as the server and its senders once did into the screen. */
export function createPlayer(timeline: Timeline) {
  let model: WallModel | null = null
  let receive: (message: GuestbookWallServerMessage) => void = () => {}
  let next = 0
  let position = 0

  function play(event: ReplayEvent) {
    if (event.kind === 'join') return receive({ type: 'guest_joined', guest: event.guest })
    if (event.kind === 'message') {
      return receive({ type: 'message_added', message: event.message })
    }
    const { cue, catcherId } = event
    if (cue === 'lights_on' || cue === 'lights_off') {
      if (model!.director.evening !== (cue === 'lights_on')) model!.play('lights')
      return
    }
    model!.play(cue)
    // the flowers go to whoever caught them then: to nobody where they have since been removed
    if (cue === 'bouquet') model!.director.catcher = catcherId
  }

  /** At the end, and with nothing still waiting to be said. */
  const over = () => position >= timeline.duration && !model?.busy

  /** On to `to`: what is due by then happens, and the model lives through the time between. */
  function move(to: number) {
    const passed = to - position
    position = to
    while (next < timeline.events.length && timeline.events[next]!.at <= position) {
      play(timeline.events[next++]!)
    }
    model!.tick(passed)
  }

  return {
    start(on: WallModel, send: (message: GuestbookWallServerMessage) => void) {
      model = on
      receive = send
      next = 0
      position = 0
      receive(timeline.snapshot)
    },
    get over() {
      return over()
    },
    /**
     * Runs on to `to` with no look in between, as playing up to there would have. Only onwards: to go
     * back, `start` again on a new model.
     */
    seek(to: number) {
      while (model && position < to) move(Math.min(to, position + STEP_MS))
    },
    /**
     * `ms` of the replay pass. Answers how far in it now is: past the end while notes or welcomes
     * from a crowded finish are still having their turn.
     */
    advance(ms: number): number {
      let left = ms
      while (model && left > 0 && !over()) {
        const toEnd = timeline.duration - position
        const step = Math.min(left, STEP_MS, toEnd > 0 ? toEnd : STEP_MS)
        left -= step
        move(position + step)
      }
      return position
    },
  }
}
