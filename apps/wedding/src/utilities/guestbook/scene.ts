/**
 * What the wall says about itself for the phones that show the room: where everyone is and what is
 * going on, only as it changes. The contract is qindom docs/guestbook-protocol.md. No DOM in here.
 */
import type {
  SceneFrame,
  SceneMoment,
  SceneNote,
  ScenePosition,
} from '@/interfaces/Guestbook.model'
import type { WallActor, WallModel } from './wallModel'

/**
 * Bump whenever `world.ts` lays the same tables and screen out differently, or a phone would draw
 * someone else in the room: a phone and a wall of different versions then show the plain picture.
 */
export const SCENE_VERSION = 2
export const REPORT_MS = 250
export const HEARTBEAT_MS = 5000
/** Positions travel in this many steps across the floor. */
export const SCENE_UNIT = 9999

const inUnits = (share: number) => Math.round(Math.max(0, Math.min(1, share)) * SCENE_UNIT)

interface Sent {
  x: number
  y: number
  hi: number
  hop: number
}

interface Pending {
  people: Map<number, Sent>
  size: string
  moment: string
  evening: boolean
  notes: string
  stage: string
  at: number
}

export function createSceneReporter() {
  let full = true
  let last: Pending = {
    people: new Map(),
    size: '',
    moment: '',
    evening: false,
    notes: '',
    stage: '',
    at: 0,
  }
  let pending: Pending | null = null

  /** Where they are heading, or where they have got to on their way in. */
  function whereabouts(model: WallModel, actor: WallActor): ScenePosition {
    // the way out starts from their place, the same for a phone as for the wall
    const onTheWay = actor.strolling && model.director.moment !== 'farewell'
    const { x, y } = onTheWay ? actor.position : model.target(actor)
    return [actor.guest.id, inUnits(x), inUnits(y)]
  }

  return {
    /** The next frame to send, or null when there is nothing to say. `commit` once it has left. */
    next(model: WallModel, size: [number, number], now: number): SceneFrame | null {
      const { director, bubbles } = model
      const people = new Map<number, Sent>()
      const moved: ScenePosition[] = []
      for (const actor of model.actors.values()) {
        // the phones are not told of someone who has come while the room empties
        if (director.moment === 'farewell' && !model.present(actor.guest.id)) continue
        const position = whereabouts(model, actor)
        const [id, x, y] = position
        const hi = Math.round(actor.hiRemaining)
        const hop = Math.round(actor.hopRemaining)
        const before = last.people.get(id)
        people.set(id, { x, y, hi, hop })
        // a wave or a hop that has started again has more left than when it was last looked at
        if (!full && before && before.x === x && before.y === y) {
          if (hi <= before.hi && hop <= before.hop) continue
        }
        if (hop) position.push(hi, hop)
        else if (hi) position.push(hi)
        moved.push(position)
      }

      const catcher = director.catcher ?? 0
      const moment: SceneMoment = [
        director.moment ?? '',
        director.moment ? Math.round(director.elapsed) : 0,
        catcher,
      ]
      // notes stand still while held back, so they are said again once they run on
      const quiet = model.state.isPaused || director.holdsNotes
      const notes = bubbles.visible.map(
        ({ messageId, greeting, remaining }): SceneNote => [
          messageId,
          greeting ? 1 : 0,
          Math.max(0, Math.round(remaining)),
        ],
      )
      const next: Pending = {
        people,
        size: size.join('x'),
        moment: `${director.serial} ${director.moment} ${catcher}`,
        evening: director.evening,
        notes: `${quiet} ${notes.map(([id, greeting]) => `${id}.${greeting}`).join()}`,
        stage: `${director.stage} ${[...model.back].join()}`,
        at: now,
      }

      const frame: SceneFrame = { type: 'scene', v: SCENE_VERSION }
      if (full) frame.full = true
      if (full || next.size !== last.size) frame.size = size
      if (full || moved.length) frame.p = moved
      if (full || next.moment !== last.moment) frame.moment = moment
      if (full || next.evening !== last.evening) frame.evening = director.evening
      if (full || next.notes !== last.notes) frame.notes = notes
      // and with every change of moment: a phone's own clock may have run a goodbye out early
      if (full || next.stage !== last.stage || next.moment !== last.moment) {
        frame.stage = [director.stage, [...model.back]]
      }

      const changed = Object.keys(frame).length > 2
      if (!changed && now - last.at < HEARTBEAT_MS) {
        // nothing to lose by remembering how far the waves and hops have run
        last = { ...next, at: last.at }
        return null
      }
      pending = next
      return frame
    },
    commit() {
      if (!pending) return
      last = pending
      pending = null
      full = false
    },
    /** The next frame says everything again. */
    reset() {
      full = true
      pending = null
    },
  }
}
