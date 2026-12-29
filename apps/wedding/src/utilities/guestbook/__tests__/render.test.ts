import { describe, expect, it, vi } from 'vitest'
import { ribbon } from '../lettering'
import { departure } from '../farewell'
import { drawFrame, drawWorld } from '../render'
import { drawAvatar } from '../sprite'
import { WallModel } from '../wallModel'
import { layoutWorld, wayOut } from '../world'

vi.mock('../lettering', async (original) => ({
  ...(await original<typeof import('../lettering')>()),
  ribbon: vi.fn(),
}))
vi.mock('../sprite', async (original) => ({
  ...(await original<typeof import('../sprite')>()),
  drawAvatar: vi.fn(),
}))

/** A canvas that draws nothing. */
const blank = () =>
  new Proxy({} as Record<string | symbol, unknown>, {
    get: (held, name) =>
      name in held ? held[name] : name === 'measureText' ? () => ({ width: 100 }) : () => ({}),
    set: (held, name, value) => ((held[name] = value), true),
  }) as unknown as CanvasRenderingContext2D

describe('the ribbon', () => {
  it('is the only one, with the headline in its window and the names otherwise', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const size = { width: 1920, height: 1080 }
    const layout = layoutWorld(12, size.width, size.height)
    const model = new WallModel()
    model.state.title = 'Mei & Jun'
    const labels = { welcome: 'Welcome', hi: 'Hi', say: (key: string) => key }
    const shown = () => {
      vi.mocked(ribbon).mockClear()
      drawFrame(blank(), model, layout, size, 0, labels)
      return vi.mocked(ribbon).mock.calls.map(([, text]) => text)
    }

    expect(shown()).toEqual(['Mei & Jun'])
    model.director.play('cake', [])
    // before the line, during it, and after it
    for (const [elapsed, text] of [
      [0, 'Mei & Jun'],
      [1000, 'cake'],
      [5000, 'Mei & Jun'],
    ] as const) {
      model.director.elapsed = elapsed
      expect(shown()).toEqual([text])
    }
  })
})

describe('a jumping guest', () => {
  it('has their arms up', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const size = { width: 1920, height: 1080 }
    const layout = layoutWorld(12, size.width, size.height)
    const model = new WallModel()
    const avatar = {} as never
    model.apply({
      type: 'guest_joined',
      guest: { id: 1, nickname: 'Ann', avatar, tableNumber: null },
    })
    const labels = { welcome: 'Welcome', hi: 'Hi', say: (key: string) => key }
    const arms = () => {
      vi.mocked(drawAvatar).mockClear()
      drawFrame(blank(), model, layout, size, 0, labels)
      // the couple are drawn too; the guest is the one with this look
      return vi.mocked(drawAvatar).mock.calls.find(([, look]) => look === avatar)?.[5]?.arms
    }

    expect(arms()).toBeUndefined()
    model.apply({ type: 'action', guestId: 1, action: 'jump' })
    expect(arms()).toBe('cheer')
  })
})

describe('a guest walking out in the farewell', () => {
  it('waves when their phone asks, and can be followed only by the phone that is theirs', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const size = { width: 1920, height: 1080 }
    const layout = layoutWorld(12, size.width, size.height)
    const model = new WallModel()
    const avatar = {} as never
    model.apply({ type: 'guest_joined', guest: { id: 1, nickname: 'Ann', avatar } })
    model.press('farewell')
    const place = model.target(model.actors.get(1)!)
    const walking = (t: number) => {
      const leaving = departure(1, place, t, wayOut(layout), false)
      return leaving !== 'gone' && leaving.walking
    }
    let t = 0
    while (!walking(t)) t += 100
    model.director.elapsed = t
    const labels = { welcome: 'Welcome', say: (key: string) => key }
    const drawn = (keep?: number) => {
      vi.mocked(drawAvatar).mockClear()
      const { anchors } = drawWorld(blank(), model, layout, size, 0, labels, { keep })
      const arms = vi.mocked(drawAvatar).mock.calls.find(([, look]) => look === avatar)?.[5]?.arms
      return [anchors.has(1), arms]
    }

    expect(drawn()).toEqual([false, undefined])
    expect(drawn(1)).toEqual([true, undefined])
    model.apply({ type: 'action', guestId: 1, action: 'say_hi' })
    expect(drawn()).toEqual([false, 'wave1'])
  })
})
