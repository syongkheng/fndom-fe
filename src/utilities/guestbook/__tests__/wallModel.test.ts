import { describe, expect, it } from 'vitest'
import { randomAvatar } from '../avatar'
import { bubbleProgress } from '../bubbles'
import { WallModel } from '../wallModel'

const guest = (id: number, tableNo = 1) => ({
  id,
  nickname: `g${id}`,
  tableNo,
  avatar: randomAvatar(() => 0),
})
const message = (id: number, guestId: number) => ({
  id,
  guestId,
  publicText: `m${id}`,
  createdAt: id,
})
const state = { title: 'T', tableCount: 2, isOpen: true, isPaused: false }

function loaded() {
  const model = new WallModel()
  model.apply({ type: 'snapshot', ...state, guests: [guest(1), guest(2)], messages: [] })
  return model
}

describe('WallModel', () => {
  it('seats guests per table and ignores ids it does not know', () => {
    const model = loaded()
    model.apply({ type: 'guest_joined', guest: guest(3, 2) })
    model.apply({ type: 'guest_joined', guest: guest(3, 2) })
    expect([...model.actors.values()].map((a) => a.seat)).toEqual([0, 1, 0])
    model.apply({ type: 'message_added', message: message(1, 99) })
    model.apply({ type: 'action', guestId: 99, action: 'up' })
    expect(model.messages.size).toBe(0)
  })

  it('shows new messages, greets with the newest and drops removed ones', () => {
    const model = loaded()
    model.apply({ type: 'message_added', message: message(1, 1) })
    model.apply({ type: 'message_added', message: message(2, 1) })
    model.tick(0)
    expect(model.bubbles.visible.map((b) => b.text)).toEqual(['m1'])
    model.apply({ type: 'message_removed', messageId: 2 })
    model.tick(10_000)
    model.apply({ type: 'action', guestId: 1, action: 'say_greeting' })
    model.tick(0)
    expect(model.bubbles.visible.map((b) => b.text)).toEqual(['m1'])
    model.apply({ type: 'guest_removed', guestId: 1 })
    expect(model.actors.has(1)).toBe(false)
    expect(model.messages.size).toBe(0)
    expect(model.bubbles.visible).toEqual([])
  })

  it('keeps heads out of the row above, however far up a guest walks', () => {
    const model = loaded()
    model.setSpriteHeight(0.33)
    for (let i = 0; i < 20; i++) model.apply({ type: 'action', guestId: 1, action: 'up' })
    const actor = model.actors.get(1)!
    expect(model.target(actor).y).toBeCloseTo(-0.17)
    model.apply({ type: 'action', guestId: 1, action: 'down' })
    expect(model.target(actor).y).toBeGreaterThan(-0.17)
  })

  it('walks, and holds everything while paused', () => {
    const model = loaded()
    const before = model.actors.get(1)!.position.x
    model.apply({ type: 'action', guestId: 1, action: 'left' })
    model.tick(1000)
    expect(model.actors.get(1)!.position.x).toBeLessThan(before)

    model.apply({ type: 'event_updated', ...state, isPaused: true })
    model.apply({ type: 'action', guestId: 1, action: 'say_hi' })
    model.apply({ type: 'message_added', message: message(1, 1) })
    model.tick(20_000)
    expect(model.actors.get(1)!.hiRemaining).toBe(0)
    expect(model.bubbles.visible).toEqual([])
    model.apply({ type: 'event_updated', ...state })
    model.tick(1)
    expect(model.bubbles.visible).toHaveLength(1)
  })

  it('freezes a bubble countdown while paused', () => {
    const model = loaded()
    model.apply({ type: 'message_added', message: message(1, 1) })
    model.tick(0)
    model.tick(4000)
    const left = () => bubbleProgress(model.bubbles.visible[0].remaining)
    expect(left()).toBeCloseTo(0.6)
    model.apply({ type: 'event_updated', ...state, isPaused: true })
    model.tick(20_000)
    expect(left()).toBeCloseTo(0.6)
    model.apply({ type: 'event_updated', ...state })
    model.tick(1000)
    expect(left()).toBeCloseTo(0.5)
  })

  it('resyncs from a new snapshot: keeps positions, shows what was missed', () => {
    const model = loaded()
    model.apply({ type: 'action', guestId: 2, action: 'right' })
    const walked = model.actors.get(2)!.walked
    model.apply({ type: 'snapshot', ...state, guests: [guest(2)], messages: [message(5, 2)] })
    expect([...model.actors.keys()]).toEqual([2])
    expect(model.actors.get(2)!.walked).toEqual(walked)
    model.tick(0)
    expect(model.bubbles.visible.map((b) => b.messageId)).toEqual([5])
  })

  it('keeps guests without a table at the entrance, free to roam the floor', () => {
    const model = loaded()
    model.setSpriteHeight(0.33, 0.1)
    model.apply({ type: 'guest_joined', guest: guest(3, 0) })
    const actor = model.actors.get(3)!
    expect(actor.table).toBe(0)
    expect(model.target(actor).y).toBeGreaterThan(0.9)
    for (let i = 0; i < 60; i++) {
      model.apply({ type: 'action', guestId: 3, action: 'up' })
      model.apply({ type: 'action', guestId: 3, action: 'left' })
    }
    // as far as the far corner, but not onto the stage
    expect(model.target(actor).y).toBeCloseTo(0.1)
    expect(model.target(actor).x).toBeCloseTo(0.015)
    model.apply({ type: 'action', guestId: 3, action: 'down' })
    expect(model.target(actor).y).toBeGreaterThan(0.1)
  })

  it('moves guests to the entrance when their table goes, and back when it returns', () => {
    const model = new WallModel()
    model.apply({ type: 'snapshot', ...state, guests: [guest(1, 2), guest(2, 0)], messages: [] })
    model.apply({ type: 'action', guestId: 1, action: 'left' })
    model.apply({ type: 'event_updated', ...state, tableCount: 1 })
    const actor = model.actors.get(1)!
    expect([actor.table, actor.seat, actor.walked]).toEqual([0, 0, { x: 0, y: 0 }])
    expect(model.actors.get(2)!.seat).toBe(1)
    expect(actor.position).toEqual(model.target(actor))
    model.apply({ type: 'event_updated', ...state })
    expect([actor.table, actor.seat]).toEqual([2, 0])
  })
})
