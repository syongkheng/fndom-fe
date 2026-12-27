import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick, watch } from 'vue'
import { BUBBLE_MS, GREET_COOLDOWN_MS, PUBLIC_TEXT_MAX_LENGTH } from '@/constants/Guestbook'
import en from '@/locales/en'
import { placeBubble, placeUnder, tailEdge, type Box } from '../bubbles'
import { character } from '../cast'
import { COUPLE_HEIGHT, COUPLE_WIDTH, drawPartner } from '../couple'
import { ribbon } from '../lettering'
import { drawFrame } from '../render'
import { PERSON } from '../sprite'
import { createTryParty, TRY_DRAW, TRY_GUEST_ID, TRY_HEIGHT, TRY_TABLES } from '../tryParty'
import { aisle, floorSpots, frontRow, layoutWorld, walls } from '../world'

vi.mock('../bubbles', async (original) => {
  const real = await original<typeof import('../bubbles')>()
  return {
    ...real,
    placeBubble: vi.fn(real.placeBubble),
    placeUnder: vi.fn(real.placeUnder),
    tailEdge: vi.fn(real.tailEdge),
  }
})
vi.mock('../lettering', async (original) => ({
  ...(await original<typeof import('../lettering')>()),
  ribbon: vi.fn(),
}))
vi.mock('../couple', async (original) => ({
  ...(await original<typeof import('../couple')>()),
  drawPartner: vi.fn(),
}))

const AVATAR = character('woman', () => 0)
const YOU = TRY_GUEST_ID

/** The same numbers every run. */
function seeded() {
  let n = 7
  return () => (n = (n * 48271) % 2147483647) / 2147483647
}

/** A room as the screen sets it up, on a box this wide. */
function room(options: Parameters<typeof createTryParty>[3] = {}, width = 573) {
  const party = createTryParty(en.guestbook.demo, 'You', AVATAR, { random: seeded(), ...options })
  const layout = layoutWorld(TRY_TABLES, width, TRY_HEIGHT)
  party.model.setFloor(floorSpots(layout), frontRow(layout), walls(layout), aisle(layout))
  const me = () => party.model.actors.get(YOU)!
  /** Lets this long pass, a frame or so at a time. */
  const pass = (ms: number) => {
    for (let t = 0; t < ms; t += 50) party.tick(50)
  }
  const bubbles = () => party.model.bubbles.visible
  const mine = () => bubbles().filter((b) => b.guestId === YOU)
  return { ...party, layout, me, pass, bubbles, mine }
}

/** A canvas that draws nothing, but notes where it was last moved to; text is about as wide as real. */
function blank() {
  const at = { y: 0 }
  /** Bold letters are some 0.55 of the type size wide; a W and Chinese characters all of it. */
  const measure = (size: number) => (text: string) => ({
    width: [...text].reduce(
      (sum, c) => sum + size * (c === 'W' || c.charCodeAt(0) > 0x2e80 ? 1 : 0.55),
      0,
    ),
  })
  const ctx = new Proxy({} as Record<string | symbol, unknown>, {
    get: (held, name) => {
      if (name in held) return held[name]
      if (name === 'translate') return (_x: number, y: number) => (at.y = y)
      if (name === 'measureText')
        return measure(Number(/(\d+)px/.exec(String(held.font))?.[1] ?? 10))
      return () => ({})
    },
    set: (held, name, value) => ((held[name] = value), true),
  }) as unknown as CanvasRenderingContext2D
  return { ctx, at }
}

beforeEach(() => {
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
})

describe('the demo as it opens', () => {
  it('is alive with no taps: a room, two different wishes and the visitor walking in', () => {
    const { model, controls, pass, bubbles, me } = room()

    expect(model.state.title).toBe('Demo: our wedding day')
    expect(model.state.tableCount).toBe(TRY_TABLES)
    expect(model.actors.size).toBe(9)
    expect(me().strolling).toBe(true)
    expect(me().pointRemaining).toBeGreaterThan(0)
    expect(controls.me?.guest).toMatchObject({ nickname: 'You', avatar: AVATAR })
    pass(50)
    expect(new Set(bubbles().map((b) => b.text)).size).toBe(2)
    expect(model.welcomed?.guest.id).toBe(YOU)
  })

  it('has pretend guests who only walk, wave and jump, and never take the gold arrow', () => {
    const { model, pass } = room()
    const applied = vi.spyOn(model, 'apply')

    pass(60_000)

    const actions = applied.mock.calls.map(([message]) => message)
    expect(actions.every((m) => m.type === 'action')).toBe(true)
    const done = new Set(actions.map((m) => (m.type === 'action' ? m.action : '')))
    expect([...done].sort()).toEqual(['down', 'jump', 'left', 'right', 'say_hi', 'up'])
    for (const [id, actor] of model.actors) {
      if (id !== YOU) expect(actor.pointRemaining).toBe(0)
    }
    expect(model.messages.size).toBe(2)
  })

  it('stands still for anyone who asked for less motion, but answers their own presses', () => {
    const { model, controls, pass, me } = room({ still: true })
    const applied = vi.spyOn(model, 'apply')

    pass(30_000)
    expect(applied).not.toHaveBeenCalled()

    const before = model.target(me())
    controls.act('left')
    expect(model.target(me()).x).toBeLessThan(before.x)
    controls.act('jump')
    expect(me().hopRemaining).toBeGreaterThan(0)
  })
})

describe('the gold arrow', () => {
  it.each([430, 480, 573, 607, 900])(
    'has no note settled where the visitor will stop, %i wide',
    (width) => {
      const { model, layout, me, tick } = room({}, width)
      tick(100)
      const size = { width, height: TRY_HEIGHT }
      const labels = { welcome: 'Welcome', hi: 'Hi', say: (key: string) => key }
      vi.mocked(tailEdge).mockClear()

      drawFrame(blank().ctx, model, layout, size, 0, labels, TRY_DRAW)

      const to = model.target(me())
      const x = layout.floor.x + to.x * layout.floor.width
      const head = layout.floor.y + to.y * layout.floor.height - PERSON.tall * layout.scale
      // the arrow's picture: 12 by 12 of its own pixels, just over their head
      const dot = Math.max(2, layout.scale)
      const arrow = { x: x - 6 * dot, y: head - 14 * dot, width: 12 * dot, height: 12 * dot }
      expect(vi.mocked(tailEdge).mock.calls).toHaveLength(2)
      for (const [note] of vi.mocked(tailEdge).mock.calls) {
        const over =
          note.x < arrow.x + arrow.width &&
          note.x + note.width > arrow.x &&
          note.y < arrow.y + arrow.height &&
          note.y + note.height > arrow.y
        expect(over, JSON.stringify({ note, arrow })).toBe(false)
      }
    },
  )
})

describe('the demo phone', () => {
  it('walks the visitor and points at them', () => {
    const { controls, pass, me, model } = room({ still: true })
    pass(20_000)
    expect(me().strolling).toBe(false)
    expect(me().pointRemaining).toBe(0)
    const before = model.target(me())

    controls.act('up')

    expect(model.target(me()).y).toBeLessThan(before.y)
    expect(me().pointRemaining).toBeGreaterThan(0)
  })

  it('puts a wish on the big screen, and counts down only while the screen is running', async () => {
    vi.useFakeTimers()
    const { controls, pass, mine } = room({ still: true })

    const sent = controls.sendMessage('Much love', false)
    expect(controls.sending).toBe(true)
    expect(await sent).toBe(true)
    pass(50)

    expect(mine().map((b) => b.text)).toEqual(['Much love'])
    expect(controls.sending).toBe(false)
    expect(controls.outcome).toBe('shown')
    expect(controls.me).toMatchObject({ messagesRemaining: 2 })
    expect(controls.me?.messages.map((m) => m.publicText)).toEqual(['Much love'])
    expect(controls.greetWait).toBe(BUBBLE_MS / 1000)
    // paused off screen: the room's clock and the countdown rest together
    vi.advanceTimersByTime(60_000)
    expect(controls.greetWait).toBe(BUBBLE_MS / 1000)
    pass(3000)
    expect(controls.greetWait).toBe(BUBBLE_MS / 1000 - 3)
    vi.useRealTimers()
  })

  it('shows the wish again once the countdown is over, not before', async () => {
    const { controls, pass, mine } = room({ still: true })
    await controls.sendMessage('Much love', false)
    pass(BUBBLE_MS + 500)
    expect(controls.greetWait).toBe(0)
    expect(mine()).toHaveLength(0)

    controls.act('say_greeting')
    pass(50)

    expect(mine()).toMatchObject([{ text: 'Much love', greeting: true }])
    expect(controls.greetWait).toBe(GREET_COOLDOWN_MS / 1000)
    expect(controls.outcome).toBeNull()
  })

  it('says each time that a wish went, so that the form closes each time', async () => {
    const { controls } = room({ still: true })
    const heard: unknown[] = []
    watch(
      () => controls.outcome,
      (outcome) => heard.push(outcome),
    )

    await controls.sendMessage('One', false)
    await nextTick()
    await controls.sendMessage('Two', false)
    await nextTick()

    expect(heard.filter(Boolean)).toEqual(['shown', 'shown'])
  })

  it('never puts a secret note on the screen', async () => {
    const { controls, pass, model } = room({ still: true })
    const before = model.messages.size

    await controls.sendMessage('Only for you two', true)
    pass(1000)

    expect(model.messages.size).toBe(before)
    expect(controls.me?.messages).toMatchObject([{ publicText: null, hasPrivateText: true }])
    expect(controls.outcome).toBe('kept')
    pass(BUBBLE_MS)
    expect(controls.outcome).toBeNull()
  })

  it('dresses the visitor as another character, on the screen too', () => {
    const { controls, dress, me } = room({ still: true })
    const look = character('grandfather', () => 0.5)

    dress(look)

    expect(controls.me?.guest.avatar).toEqual(look)
    expect(me().guest).toMatchObject({ nickname: 'You', avatar: look })
  })
})

describe('the title ribbon', () => {
  // the boxes the demo can have: tall and narrow on a small phone, to wide and low on its side
  it.each([260, 300, 360, 430, 520, 573, 700, 900, 1200, 1800])(
    'stays above the couple on a screen %i wide',
    (width) => {
      vi.mocked(drawPartner).mockClear()
      const { model, layout, tick } = room({}, width)
      tick(50)
      const size = { width, height: TRY_HEIGHT }
      const labels = { welcome: 'Welcome', hi: 'Hi', say: (key: string) => key }
      const { ctx, at } = blank()
      // the ribbon is drawn about where the canvas was moved to; its tails hang lowest, this far
      // below its middle (lettering.ribbon)
      let bottom = 0
      vi.mocked(ribbon).mockImplementation((_ctx, title, _x, y, type) => {
        expect(title).toBe('Demo: our wedding day')
        bottom = at.y + y + type * 1.09
      })

      drawFrame(ctx, model, layout, size, 0, labels)

      expect(bottom).toBeGreaterThan(0)
      const heads = vi
        .mocked(drawPartner)
        .mock.calls.map(([, , , , feet, u]) => (feet - COUPLE_HEIGHT) * u)
      expect(heads).toHaveLength(2)
      expect(bottom).toBeLessThanOrEqual(Math.min(...heads))
    },
  )
})

describe('notes and the couple', () => {
  const longest = (words: string) => words.repeat(20).slice(0, PUBLIC_TEXT_MAX_LENGTH)
  const wishes = {
    'a short wish': 'Cheers!',
    'the longest English wish': longest('Wishing you love and laughter, '),
    'the longest Chinese wish': longest('祝你们百年好合，永远幸福快乐。'),
  }

  // the demo's screen is never drawn narrower than it is tall
  it.each(
    [430, 440, 480, 573, 607, 723, 900, 1200, 1800].flatMap((width) =>
      Object.entries(wishes).map(([name, words]) => ({ width, name, words })),
    ),
  )('$name from right below the stage stays off them, $width wide', async ({ width, words }) => {
    vi.mocked(drawPartner).mockClear()
    const { controls, model, layout, me, pass, tick } = room({ still: true }, width)
    pass(20_000)
    // nine guests, each with a place of their own to stand
    expect(new Set([...model.actors.values()].map((a) => a.slot)).size).toBe(model.actors.size)
    expect(floorSpots(layout).length).toBeGreaterThanOrEqual(model.actors.size)
    // in under the couple, then as far up as the wall itself lets a guest go
    for (let i = 0; i < 40; i++) {
      const off = model.target(me()).x - 0.5
      if (Math.abs(off) > 0.02) controls.act(off > 0 ? 'left' : 'right')
    }
    for (let i = 0; i < 30; i++) controls.act('up')
    pass(20_000)
    expect(me().position.y).toBeCloseTo(frontRow(layout), 2)
    await controls.sendMessage(words, false)
    tick(50)
    vi.mocked(placeBubble).mockClear()
    vi.mocked(placeUnder).mockClear()

    const size = { width, height: TRY_HEIGHT }
    const labels = { welcome: 'Welcome', hi: 'Hi', say: (key: string) => key }
    drawFrame(blank().ctx, model, layout, size, 0, labels, TRY_DRAW)

    const partners = vi.mocked(drawPartner).mock.calls.map(([, , , x, feet, u]) => ({
      left: (x - COUPLE_WIDTH / 2) * u,
      right: (x + COUPLE_WIDTH / 2) * u,
      top: (feet - COUPLE_HEIGHT) * u,
      bottom: feet * u,
    }))
    const above = vi.mocked(placeBubble).mock.results.map((r) => r.value as Box)
    const below = vi.mocked(placeUnder).mock.results.map((r) => r.value as Box)
    const notes = [...above, ...below]
    expect(partners).toHaveLength(2)
    // theirs is the only note still up: a short one over their head, a long one under their feet
    expect(notes).toHaveLength(1)
    const feet = layout.floor.y + me().position.y * layout.floor.height
    if (words === wishes['a short wish']) {
      expect(below).toHaveLength(0)
      expect(above[0]!.y + above[0]!.height).toBeLessThanOrEqual(feet - PERSON.tall * layout.scale)
    } else {
      expect(below).toHaveLength(1)
      expect(below[0]!.y).toBeGreaterThan(feet)
      expect(below[0]!.y + below[0]!.height).toBeLessThanOrEqual(TRY_HEIGHT)
    }
    for (const note of notes) {
      for (const partner of partners) {
        const over =
          note.x < partner.right &&
          note.x + note.width > partner.left &&
          note.y < partner.bottom &&
          note.y + note.height > partner.top
        expect(over, JSON.stringify({ note, partner })).toBe(false)
      }
    }
  })
})

describe('notes and the couple, with the room talking and the visitor on the move', () => {
  const longest = (words: string) => words.repeat(100).slice(0, PUBLIC_TEXT_MAX_LENGTH)
  const wishes = {
    'a short wish': 'Cheers!',
    'the longest English wish': longest('Wishing you love and laughter, '),
    'the longest Chinese wish': longest('祝你们百年好合，永远幸福快乐。'),
    'the widest wish': longest('W'),
  }
  /** Across the room under the couple, up to them, along the front both ways, and back down. */
  const walk = (
    [
      ['left', 4],
      ['up', 14],
      ['right', 8],
      ['down', 3],
      ['left', 8],
      ['up', 6],
      ['right', 4],
      ['down', 14],
      ['left', 6],
      ['up', 14],
    ] as const
  ).flatMap(([key, times]) => Array<typeof key>(times).fill(key))

  /** Two boxes over each other by more than `slack` both ways. */
  const over = (a: Box, b: Box, slack = 0) =>
    Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > slack &&
    Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > slack

  it.each(
    [430, 480, 607, 900, 1800].flatMap((width) =>
      Object.entries(wishes).map(([name, words]) => ({ width, name, words })),
    ),
  )('keeps every note readable and off them: $name, $width wide', async ({ width, words }) => {
    vi.useFakeTimers()
    vi.mocked(drawPartner).mockClear()
    const { controls, model, layout, pass, bubbles, tick } = room({}, width)
    const size = { width, height: TRY_HEIGHT }
    const labels = { welcome: 'Welcome', hi: 'Hi', say: (key: string) => key }
    const { ctx } = blank()
    pass(100)
    const others = [...model.messages.values()]
    const sent = controls.sendMessage(words, false)
    await vi.advanceTimersByTimeAsync(600)
    await sent
    const mine = [...model.messages.values()].find((m) => m.guestId === YOU)!

    let most = 0
    for (const key of walk) {
      controls.act(key)
      // as long as the room keeps talking: the screen is never short of notes
      for (const message of [...others, mine]) model.bubbles.push(message)
      tick(150)
      vi.mocked(tailEdge).mockClear()
      drawFrame(ctx, model, layout, size, 0, labels, TRY_DRAW)
      // one card drawn for each note up, where it was drawn
      const notes = vi.mocked(tailEdge).mock.calls.map(([box]) => box)
      expect(notes).toHaveLength(bubbles().length)
      most = Math.max(most, notes.length)
      const partners = vi.mocked(drawPartner).mock.calls.map(([, , , x, feet, u]) => ({
        x: (x - COUPLE_WIDTH / 2) * u,
        y: (feet - COUPLE_HEIGHT) * u,
        width: COUPLE_WIDTH * u,
        height: COUPLE_HEIGHT * u,
      }))
      for (const [i, note] of notes.entries()) {
        for (const partner of partners) {
          expect(over(note, partner), JSON.stringify({ note, partner })).toBe(false)
        }
        // a note's padding is 6: that much can be shared and every word still read
        for (const other of notes.slice(i + 1)) {
          expect(over(note, other, 6), JSON.stringify({ note, other })).toBe(false)
        }
        expect(note.x).toBeGreaterThanOrEqual(0)
        expect(note.x + note.width).toBeLessThanOrEqual(width)
        expect(note.y + note.height).toBeLessThanOrEqual(TRY_HEIGHT)
      }
    }
    expect(most).toBe(3)
    vi.useRealTimers()
  })
})
