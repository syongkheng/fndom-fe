import { describe, expect, it } from 'vitest'
import {
  AVATAR_PARTS,
  BUBBLE_MS,
  CLOTHES_PALETTE,
  HAIR_PALETTE,
  SKIN_PALETTE,
} from '@/constants/Guestbook'
import en from '@/locales/en'
import zh from '@/locales/zh'
import { randomAvatar } from '../avatar'
import { BubbleQueue, bubbleProgress, placeBubble, placeNames } from '../bubbles'
import { createDemo } from '../demo'
import { ENTRANCE_TABLE_NO, seatOf } from '../seat'
import { joinLink, parseTableParam, wallLink } from '../links'
import { redactPath } from '../redact'
import { averageColor, colorsFromPixels, snapToPalette } from '../selfie'
import { avatarPixels, shade, SPRITE_HEIGHT, SPRITE_WIDTH } from '../sprite'
import { isBlank, textLength, truncate, wrapText } from '../text'
import { entranceSpot, layoutWorld, ROAM, seatOffset, walk } from '../world'

const message = (id: number, guestId = id) => ({
  id,
  guestId,
  publicText: `m${id}`,
  createdAt: id,
})

describe('text', () => {
  it('counts code points and rejects invisible-only text', () => {
    expect(textLength('喜𠮷🎉')).toBe(3)
    expect(isBlank(' \u200b\n ')).toBe(true)
    expect(isBlank('好')).toBe(false)
  })

  it('wraps at spaces, and inside Chinese or long words', () => {
    const measure = (s: string) => [...s].length
    expect(wrapText('happy for you both', 9, measure)).toEqual(['happy for', 'you both'])
    expect(wrapText('祝你们幸福快乐', 3, measure)).toEqual(['祝你们', '幸福快', '乐'])
    expect(wrapText('abcdefg', 3, measure)).toEqual(['abc', 'def', 'g'])
  })
})

describe('links and privacy', () => {
  it('builds links with the wall key in the fragment', () => {
    expect(joinLink('https://a.test', 'tok', 3)).toBe('https://a.test/g/tok?t=3')
    expect(joinLink('https://a.test', 'tok')).toBe('https://a.test/g/tok')
    expect(wallLink('https://a.test', 'key')).toBe('https://a.test/guestbook/wall#key')
  })

  it('accepts only tables that exist', () => {
    expect(parseTableParam('3', 5)).toBe(3)
    for (const bad of ['0', '6', '2.5', 'x', undefined, ['1']]) {
      expect(parseTableParam(bad, 5)).toBeNull()
    }
  })

  it('takes the join token out of tracked paths', () => {
    expect(redactPath('/g/abc123?t=1')).toBe('/g/:token?t=1')
    expect(redactPath('https://a.test/g/abc123')).toBe('https://a.test/g/:token')
    expect(redactPath('/guestbook/admin')).toBe('/guestbook/admin')
  })
})

describe('selfie colours', () => {
  it('averages only the given region', () => {
    // 2×1 image: red, blue
    const data = new Uint8ClampedArray([255, 0, 0, 255, 0, 0, 255, 255])
    expect(averageColor(data, 2, 1, [[0, 0, 0.5, 1]])).toEqual([255, 0, 0])
    expect(averageColor(data, 2, 1, [[0, 0, 1, 1]])).toEqual([128, 0, 128])
  })

  it('snaps to the nearest palette colour', () => {
    expect(snapToPalette([30, 25, 20], HAIR_PALETTE)).toBe('#1c1716')
    expect(snapToPalette([250, 222, 205], SKIN_PALETTE)).toBe('#fbe0cc')
  })

  it('returns palette colours for a whole photo', () => {
    const data = new Uint8ClampedArray(60 * 80 * 4).fill(10)
    const colours = colorsFromPixels(data, 60, 80)
    expect(colours.hairColor).toBe('#1c1716')
    expect(SKIN_PALETTE).toContain(colours.skinColor)
  })
})

describe('sprite', () => {
  it('stays on its grid for every part and both steps', () => {
    const base = randomAvatar(() => 0)
    for (const [part, options] of Object.entries(AVATAR_PARTS)) {
      for (const option of options) {
        for (const step of [0, 1] as const) {
          for (const p of avatarPixels({ ...base, [part]: option }, step)) {
            expect(p.x >= 0 && p.x + p.w <= SPRITE_WIDTH).toBe(true)
            expect(p.y >= 0 && p.y + p.h <= SPRITE_HEIGHT).toBe(true)
          }
        }
      }
    }
  })

  it('shades towards black and white', () => {
    expect(shade('#808080', -50)).toBe('#404040')
    expect(shade('#000000', 100)).toBe('#ffffff')
  })
})

describe('world', () => {
  it('stops at the given top edge', () => {
    const home = seatOffset(0)
    let walked = { x: 0, y: 0 }
    for (let i = 0; i < 20; i++) walked = walk(home, walked, 'up', -0.2)
    expect(home.y + walked.y).toBeCloseTo(-0.2)
  })

  it.each([1, 7, 12, 50])('fits %i tables on a wide and a tall screen', (count) => {
    for (const [w, h] of [
      [1512, 982],
      [800, 1280],
    ]) {
      const { cells, stage, scale } = layoutWorld(count, w, h)
      expect(cells).toHaveLength(count)
      expect(scale).toBeGreaterThanOrEqual(1)
      for (const c of cells) {
        expect(c.cx - c.width / 2).toBeGreaterThanOrEqual(-0.5)
        expect(c.cx + c.width / 2).toBeLessThanOrEqual(w + 0.5)
        expect(c.cy - c.height / 2).toBeGreaterThanOrEqual(stage.y + stage.height)
        expect(c.cy + c.height / 2).toBeLessThanOrEqual(h)
      }
    }
  })

  it('keeps a walker near its table', () => {
    const home = seatOffset(0)
    let walked = { x: 0, y: 0 }
    for (let i = 0; i < 50; i++) walked = walk(home, walked, 'left')
    expect(home.x + walked.x).toBeCloseTo(-ROAM.x)
    // one step back moves at once, with no dead zone at the edge
    expect(walk(home, walked, 'right').x).toBeGreaterThan(walked.x)
  })
})

describe('bubbles', () => {
  it('shows at most five, queues the rest and expires them after ten seconds', () => {
    const queue = new BubbleQueue()
    for (let i = 1; i <= 7; i++) queue.push(message(i))
    queue.tick(0, [])
    expect(queue.visible.map((b) => b.messageId)).toEqual([1, 2, 3, 4, 5])
    queue.tick(BUBBLE_MS, [])
    expect(queue.visible.map((b) => b.messageId)).toEqual([6, 7])
  })

  it('lets each message of a guest finish before the next, dropping none', () => {
    const queue = new BubbleQueue()
    queue.push(message(1, 9))
    queue.tick(0, [])
    queue.push(message(2, 9))
    queue.push(message(3, 9))
    const seen: number[] = []
    for (let i = 0; i < 3; i++) {
      seen.push(...queue.visible.map((b) => b.messageId))
      queue.tick(BUBBLE_MS - 1, [])
      expect(queue.visible.map((b) => b.messageId)).toEqual([seen[i]])
      queue.tick(1, [])
    }
    expect(seen).toEqual([1, 2, 3])
    queue.push(message(4, 9))
    queue.tick(0, [])
    queue.removeMessage(4)
    expect(queue.visible).toEqual([])
  })

  it('puts new messages ahead of greetings and throttles greeting presses', () => {
    const queue = new BubbleQueue()
    for (let i = 1; i <= 8; i++) queue.greet(message(i))
    queue.greet(message(1))
    queue.tick(0, [])
    expect(queue.visible.map((b) => b.messageId)).toEqual([1, 2, 3])
    queue.push(message(20))
    queue.tick(1, [])
    expect(queue.visible.map((b) => b.messageId)).toContain(20)

    const one = new BubbleQueue()
    one.greet(message(1))
    one.tick(0, [])
    one.tick(BUBBLE_MS, [])
    one.greet(message(1))
    one.tick(0, [])
    expect(one.visible).toEqual([])
  })

  it('leaves a gap before a lone message comes back', () => {
    const queue = new BubbleQueue()
    const idle = [message(1)]
    queue.tick(0, idle)
    queue.tick(BUBBLE_MS, idle)
    expect(queue.visible).toEqual([])
    queue.tick(14_000, idle)
    expect(queue.visible).toEqual([])
    queue.tick(1000, idle)
    expect(queue.visible).toHaveLength(1)
  })

  it('brings old messages back in turn when it is quiet', () => {
    const queue = new BubbleQueue()
    const idle = [message(1), message(2), message(3)]
    queue.tick(0, idle)
    queue.tick(5000, idle)
    expect(queue.visible.map((b) => b.messageId)).toEqual([1, 2])
    queue.tick(BUBBLE_MS, idle)
    queue.tick(4000, idle)
    expect(queue.visible.map((b) => b.messageId)).toEqual([3])
  })

  it('drops a crossing nickname a line, or leaves it out', () => {
    const tag = (text: string, x: number) => ({ text, x, y: 10, width: 40 })
    const out = placeNames([tag('a', 0), tag('b', 10), tag('c', 20), tag('d', 100)], 12)
    expect(out.map((n) => [n.text, n.y])).toEqual([
      ['a', 10],
      ['b', 22],
      ['d', 10],
    ])
  })

  it('moves a bubble aside rather than covering another', () => {
    const size = { width: 100, height: 50 }
    const bounds = { width: 800, height: 600 }
    const first = placeBubble({ x: 400, y: 300 }, size, bounds, [])
    const second = placeBubble({ x: 400, y: 300 }, size, bounds, [first])
    const apart =
      second.x >= first.x + first.width ||
      second.x + second.width <= first.x ||
      second.y >= first.y + first.height ||
      second.y + second.height <= first.y
    expect(apart).toBe(true)
  })
})

describe('the entrance', () => {
  it('takes guests without a table, or whose table has gone', () => {
    expect([seatOf(3, 5), seatOf(5, 5), seatOf(6, 5), seatOf(0, 5)]).toEqual([3, 5, 0, 0])
  })

  it('has its own strip below every table, for any table count', () => {
    for (const count of [1, 12, 50]) {
      const { cells, entrance } = layoutWorld(count, 1512, 982)
      for (const cell of cells) {
        expect(cell.cy + cell.height / 2).toBeLessThanOrEqual(entrance.y + 0.5)
      }
    }
  })

  it('is in the demo', () => {
    const { snapshot } = createDemo({ title: 'T', names: ['a'], messages: ['m'] }, 3)
    const guests = snapshot.type === 'snapshot' ? snapshot.guests : []
    expect(guests.filter((g) => g.tableNo === ENTRANCE_TABLE_NO).length).toBeGreaterThan(0)
  })
})

describe('bubble countdown', () => {
  it('runs from full to empty over the bubble time, never outside it', () => {
    expect(bubbleProgress(BUBBLE_MS)).toBe(1)
    expect(bubbleProgress(BUBBLE_MS / 4)).toBe(0.25)
    expect(bubbleProgress(-40)).toBe(0)
    expect(bubbleProgress(BUBBLE_MS + 1)).toBe(1)
  })
})

describe('keeping the room visible', () => {
  const size = { width: 100, height: 50 }
  const bounds = { width: 800, height: 600 }
  const anchor = { x: 400, y: 300 }

  it('moves a bubble off a table number or a guest when there is room', () => {
    const table = { x: 380, y: 260, width: 40, height: 30, weight: 3 }
    const box = placeBubble(anchor, size, bounds, [], [table])
    const clear =
      box.x >= table.x + table.width ||
      box.x + box.width <= table.x ||
      box.y >= table.y + table.height ||
      box.y + box.height <= table.y
    expect(clear).toBe(true)
  })

  it('still places it above the speaker when there is no room anywhere', () => {
    const everywhere = { x: 0, y: 0, ...bounds, weight: 1 }
    expect(placeBubble(anchor, size, bounds, [], [everywhere])).toEqual({
      x: 350,
      y: 250,
      ...size,
    })
  })

  it('leaves a bubble where it is when a guest walks under it', () => {
    const first = placeBubble(anchor, size, bounds, [])
    const held = { x: first.x - anchor.x, y: first.y - anchor.y }
    const walker = { x: 380, y: 260, width: 40, height: 30, weight: 3 }
    expect(placeBubble(anchor, size, bounds, [], [walker], held)).toEqual(first)
    // another bubble in the way does move it
    expect(placeBubble(anchor, size, bounds, [first], [], held)).not.toEqual(first)
  })

  it('cuts a long name with an ellipsis instead of squashing it', () => {
    const measure = (text: string) => [...text].length
    expect(truncate('Auntie May', 20, measure)).toBe('Auntie May')
    expect(truncate('Great Auntie Margaret', 8, measure)).toBe('Great A…')
    expect(truncate('喜喜喜喜喜', 3, measure)).toBe('喜喜…')
  })

  it('never stands two guests at the entrance on the same spot', () => {
    const spots = Array.from({ length: 500 }, (_, seat) => entranceSpot(seat, 500))
    expect(new Set(spots.map((p) => `${p.x.toFixed(4)},${p.y.toFixed(4)}`)).size).toBe(500)
    for (const { x, y } of spots) {
      expect(x).toBeGreaterThan(0)
      expect(x).toBeLessThan(1)
      expect(y).toBeLessThanOrEqual(1)
    }
    // a small group is spread across the strip rather than bunched
    const few = Array.from({ length: 10 }, (_, seat) => entranceSpot(seat, 10).x)
    expect(Math.max(...few) - Math.min(...few)).toBeCloseTo(0.45)
  })
})

describe('colour names', () => {
  it('has a spoken name for every swatch in both languages', () => {
    for (const colour of [...SKIN_PALETTE, ...HAIR_PALETTE, ...CLOTHES_PALETTE]) {
      for (const locale of [en, zh]) {
        const names: Record<string, string> = locale.guestbook.avatar.colours
        expect(names[`c${colour.slice(1)}`], colour).toBeTruthy()
      }
    }
  })
})
