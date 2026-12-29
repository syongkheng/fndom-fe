/**
 * The wall's room as a phone knows it, from what the server passes on. Nothing is decided here: the
 * wall says where everyone is, and this only moves them there smoothly and runs the clocks in
 * between. No DOM in here.
 */
import type {
  GuestbookGuest,
  RoomFrame,
  RoomNote,
  SceneMoment,
  ScenePosition,
} from '@/interfaces/Guestbook.model'
import type { Bubble } from './bubbles'
import { SCENE_UNIT } from './scene'
import { WallModel } from './wallModel'
import type { Point } from './world'

/** How long a move takes to be shown: a little over the gap between two reports. */
export const GLIDE_MS = 300

export class MirrorModel extends WallModel {
  /** The wall's size, once it has been told. */
  size: [number, number] | null = null
  private glides = new Map<number, { from: Point; elapsed: number }>()

  /** With `still`, people are moved at once rather than glided. */
  receive(frame: RoomFrame, still = false): void {
    if (frame.full) this.clear(frame.guests ?? [])
    if (frame.size) this.size = frame.size
    // someone coming back into the room is put where they are, not slid there from where they had stood
    for (const position of frame.p ?? []) {
      this.place(position, still || !!frame.full || !this.present(position[0]))
    }
    if (frame.moment) this.show(frame.moment)
    // a wall that says nothing of it has the couple there
    if (frame.full) [this.director.stage, this.back] = ['here', new Set()]
    if (frame.stage) [this.director.stage, this.back] = [frame.stage[0], new Set(frame.stage[1])]
    if (frame.evening !== undefined) this.director.evening = frame.evening
    // come in on the evening as it is, rather than watching it fall
    if (frame.full) this.director.dusk = this.director.dark ? 1 : 0
    if (frame.notes) this.hold(frame.notes)
  }

  upsert(guest: GuestbookGuest): void {
    this.apply({ type: 'guest_joined', guest })
  }

  remove(guestId: number): void {
    this.apply({ type: 'guest_removed', guestId })
    this.glides.delete(guestId)
  }

  /** Whether the wall has said where they are. */
  placed(guestId: number): boolean {
    return !!this.actors.get(guestId)?.walkedTo
  }

  private clear(guests: GuestbookGuest[]): void {
    this.actors.clear()
    this.glides.clear()
    for (const guest of guests) this.upsert(guest)
  }

  private place([guestId, x, y, hi = 0, hop = 0]: ScenePosition, atOnce: boolean): void {
    const actor = this.actors.get(guestId)
    if (!actor) return
    const to = { x: x / SCENE_UNIT, y: y / SCENE_UNIT }
    const old = actor.walkedTo
    if (!old || atOnce) {
      actor.position = { ...to }
      this.glides.delete(guestId)
    } else if (old.x !== to.x || old.y !== to.y) {
      this.glides.set(guestId, { from: { ...actor.position }, elapsed: 0 })
    }
    actor.walkedTo = to
    actor.hiRemaining = hi
    actor.hopRemaining = hop
  }

  private show([name, elapsed, catcherId]: SceneMoment): void {
    const moment = name || null
    if (moment !== this.director.moment) this.director.serial++
    this.director.moment = moment
    this.director.elapsed = elapsed
    this.director.catcher = catcherId || null
  }

  /** The notes up on the wall now. One already up is kept, so that its card stays where it is. */
  private hold(notes: RoomNote[]): void {
    const up = new Map(this.bubbles.visible.map((bubble) => [bubble.messageId, bubble]))
    this.bubbles.visible = notes.map(([messageId, guestId, text, greeting, remaining]): Bubble => {
      const bubble = up.get(messageId) ?? { messageId, guestId, text, greeting: false, remaining }
      return Object.assign(bubble, { text, greeting: !!greeting, remaining })
    })
  }

  override tick(elapsedMs: number): void {
    this.director.tick(elapsedMs, this.catchers())
    for (const actor of this.actors.values()) {
      const glide = this.glides.get(actor.guest.id)
      const to = actor.walkedTo
      actor.moving = false
      if (glide && to) {
        glide.elapsed += elapsedMs
        const share = Math.min(1, glide.elapsed / GLIDE_MS)
        actor.position = {
          x: glide.from.x + (to.x - glide.from.x) * share,
          y: glide.from.y + (to.y - glide.from.y) * share,
        }
        if (share < 1) actor.moving = true
        else this.glides.delete(actor.guest.id)
      }
      actor.hiRemaining = Math.max(0, actor.hiRemaining - elapsedMs)
      actor.hopRemaining = Math.max(0, actor.hopRemaining - elapsedMs)
    }
    // as on the wall: held back, a note's time does not run
    if (this.state.isPaused || this.director.holdsNotes) return
    for (const bubble of this.bubbles.visible) bubble.remaining -= elapsedMs
    this.bubbles.visible = this.bubbles.visible.filter((bubble) => bubble.remaining > 0)
  }
}
