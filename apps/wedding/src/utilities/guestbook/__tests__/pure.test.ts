import { describe, expect, it, vi } from 'vitest'
import {
  AVATAR_PARTS,
  BUBBLE_MS,
  CLOTHES_PALETTE,
  HAIR_PALETTE,
  PUBLIC_TEXT_MAX_LENGTH,
  SKIN_PALETTE,
  WISH_EN_MAX_LENGTH,
  WISH_ICONS,
  WISH_TEMPLATES,
  WISH_ZH_MAX_LENGTH,
  WISHES,
} from '@/constants/Guestbook'
import en from '@/locales/en'
import zh from '@/locales/zh'
import { drawAmbient } from '../ambient'
import {
  BubbleQueue,
  bubbleProgress,
  placeBubble,
  placeNames,
  tailEdge,
  uncrowdedNames,
} from '../bubbles'
import { character, characters, EVERYONE } from '../cast'
import { COUPLE_HEIGHT, COUPLE_WIDTH } from '../couple'
import { createDemo } from '../demo'
import { archBox, paintEntrance } from '../entrance'
import { paintGarden, pavilionBox, pixel } from '../garden'
import { ICON_SIZE, iconPixels, type IconName } from '../icons'
import { vowAt, vowSize } from '../festivities'
import { joinLink, wallLink } from '../links'
import { coupleAt, marks } from '../moments'
import { brush, noise } from '../paint'
import { redactPath } from '@shared/utilities/redact'
import { averageColor, colorsFromPixels, snapToPalette } from '../selfie'
import { tableArt, vaseArt } from '../tables'
import {
  avatarPixels,
  HAND,
  outlinePixels,
  PERSON,
  shade,
  SPRITE_HEIGHT,
  SPRITE_WIDTH,
  type Stance,
} from '../sprite'
import { isBlank, textLength, tidyLines, truncate, wrapText } from '../text'
import { VASE_HEIGHT, VASE_WIDTH, vasePixels } from '../vase'
import {
  CARPET,
  centrepiece,
  crosses,
  crowdScale,
  doorSpot,
  doorway,
  floorSpots,
  frontRow,
  inside,
  lanterns,
  layoutWorld,
  namesRibbon,
  noteSize,
  SIDE,
  solids,
  tableRadius,
  walkFloor,
  walls,
  wayTo,
} from '../world'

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

  it('shows one blank line however many were left', () => {
    expect(tidyLines('Love you.\n\n\n \n　\nAuntie\nMay')).toBe('Love you.\n\nAuntie\nMay')
    expect(tidyLines('one\n\ntwo\n  three')).toBe('one\n\ntwo\n  three')
  })
})

describe('links and privacy', () => {
  it('builds links with the wall key in the fragment', () => {
    expect(joinLink('https://a.test', 'tok')).toBe('https://a.test/g/tok')
    expect(wallLink('https://a.test', 'key')).toBe('https://a.test/guestbook/wall#key')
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
  const someone = character('boy', () => 0)

  it('stays on its grid for every part, whatever someone is doing', () => {
    const stances: Stance[] = [
      {},
      { step: 1 },
      { step: 2 },
      { arms: 'wave1' },
      { arms: 'wave2' },
      { arms: 'cheer' },
      { blink: true },
    ]
    for (const [part, options] of Object.entries(AVATAR_PARTS)) {
      for (const option of options) {
        for (const stance of stances) {
          for (const p of avatarPixels({ ...someone, [part]: option }, stance)) {
            expect(p.x >= 0 && p.x + p.w <= SPRITE_WIDTH).toBe(true)
            expect(p.y >= 0 && p.y + p.h <= SPRITE_HEIGHT).toBe(true)
          }
        }
      }
    }
  })

  it('is ringed by an outline that covers none of it and stays within one pixel', () => {
    const cells = (list: { x: number; y: number; w: number; h: number }[]) =>
      new Set(
        list.flatMap((p) =>
          Array.from(
            { length: p.w * p.h },
            (_, i) => `${p.x + (i % p.w)},${p.y + ((i / p.w) | 0)}`,
          ),
        ),
      )
    for (const hair of AVATAR_PARTS.hair) {
      const body = avatarPixels({ ...someone, hair })
      const ring = outlinePixels(body)
      const filled = cells(body)
      expect([...cells(ring)].filter((at) => filled.has(at))).toEqual([])
      for (const p of ring) {
        expect(p.x >= -1 && p.x <= SPRITE_WIDTH).toBe(true)
        expect(p.y >= -1 && p.y <= SPRITE_HEIGHT).toBe(true)
      }
    }
  })

  it('raises a hand to where a glass or a sparkler is drawn', () => {
    const [across, up] = [SPRITE_WIDTH / 2 + HAND.x, SPRITE_HEIGHT + HAND.y]
    const covers = (stance: Stance) =>
      avatarPixels(someone, stance).some(
        (p) => p.x <= across && across < p.x + p.w && p.y <= up + 1 && up + 1 < p.y + p.h,
      )
    expect([covers({ arms: 'wave1' }), covers({})]).toEqual([true, false])
  })

  it('shades towards black and white', () => {
    expect(shade('#808080', -50)).toBe('#404040')
    expect(shade('#000000', 100)).toBe('#ffffff')
  })
})

describe('world', () => {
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

  it('keeps people readable on a large screen, however many tables', () => {
    expect(layoutWorld(50, 1512, 982).scale).toBeGreaterThanOrEqual(2)
  })

  it('walks across the floor, but not off it or onto the stage', () => {
    let at = { x: 0.5, y: 0.5 }
    for (let i = 0; i < 40; i++) at = walkFloor(walkFloor(at, 'up', 0.2), 'left', 0.2)
    expect(at).toEqual({ x: SIDE, y: 0.2 })
    // one step back moves at once, with no dead zone at the edge
    expect(walkFloor(at, 'right', 0.2).x).toBeGreaterThan(at.x)
  })
})

describe('bubbles', () => {
  it('shows at most three, queues the rest and expires them after ten seconds', () => {
    const queue = new BubbleQueue()
    for (let i = 1; i <= 7; i++) queue.push(message(i))
    queue.tick(0, [])
    expect(queue.visible.map((b) => b.messageId)).toEqual([1, 2, 3])
    queue.tick(BUBBLE_MS, [])
    expect(queue.visible.map((b) => b.messageId)).toEqual([4, 5, 6])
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
    expect(queue.visible.map((b) => b.messageId)).toEqual([1, 2])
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

  it('stacks the names of two people speaking side by side, whatever is lost to rounding', () => {
    const tag = (text: string, y: number) => ({ text, x: 50, y, width: 40, keep: true })
    for (const [y, below] of [
      [100.3, 100.3],
      [287.41, 288.9],
      [51.7, 60.2],
    ]) {
      const [first, second] = placeNames([tag('a', y!), tag('b', below!)], 18.7)
      expect(second.y - first.y).toBeCloseTo(18.7)
    }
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

describe('standing places', () => {
  it.each([1, 12, 50])('has room for 500 guests among %i tables', (count) => {
    const layout = layoutWorld(count, 1512, 982)
    const { floor, entrance, cells } = layout
    const spots = floorSpots(layout)
    expect(new Set(spots.map((p) => `${p.x},${p.y}`)).size).toBe(500)
    for (const { x, y } of spots) {
      const px = floor.x + x * floor.width
      const py = floor.y + y * floor.height
      // clear of the entrance, the stage and every table's middle
      expect(py).toBeLessThanOrEqual(entrance.y)
      expect(py).toBeGreaterThan(floor.y)
      for (const cell of cells) {
        expect(Math.hypot(px - cell.cx, py - cell.cy)).toBeGreaterThan(tableRadius(cell).ry * 0.4)
      }
    }
  })

  it.each([
    [1512, 982],
    [3840, 2160],
    [1080, 1920],
    [2560, 720],
    [844, 390],
    [320, 568],
  ])(
    'leaves room for a note between the front row and the top of the floor (%i×%i)',
    (width, height) => {
      const layout = layoutWorld(12, width, height)
      const front = frontRow(layout)
      expect(Math.min(...floorSpots(layout).map(({ y }) => y))).toBeGreaterThanOrEqual(front)
      const head = layout.floor.y + front * layout.floor.height - PERSON.tall * layout.scale
      // a line of words with its padding, and the tail
      expect(head - layout.floor.y).toBeGreaterThanOrEqual(noteSize(layout) * 2 + 8)
    },
  )

  it.each([
    [1920, 1080],
    [1512, 982],
    [3840, 2160],
    [2560, 720],
  ])('keeps the ribbon at the top, above the couple (%i×%i)', (width, height) => {
    const layout = layoutWorld(12, width, height)
    const { y, size } = namesRibbon(layout)
    const u = pixel(layout)
    expect(y - size * 0.75).toBe(layout.stage.y)
    // its tails hang a little lower than its face
    expect(y + size * 1.09).toBeLessThan((marks(layout).home.y - COUPLE_HEIGHT) * u)
  })

  it.each([
    [1920, 1080],
    [1512, 982],
    [3840, 2160],
    [2560, 720],
    [1280, 720],
    [1280, 360],
    [844, 390],
    [568, 320],
  ])('holds up "I do!" below the ribbon and beside the couple (%i×%i)', (width, height) => {
    const layout = layoutWorld(12, width, height)
    const u = pixel(layout)
    const { y, size } = namesRibbon(layout)
    const { bride, groom } = coupleAt('rings', 6500, marks(layout))
    const small = vowSize(layout)
    const wide = small * 4
    for (const [partner, side] of [
      [bride, -1],
      [groom, 1],
    ] as const) {
      const at = vowAt(partner, side, u, wide)
      // a one-row sign is 1.45 times its type high
      expect(at.y - small * 0.725).toBeGreaterThan(y + size * 1.09)
      const inner = at.x - (side * wide) / 2
      expect(side * (inner - partner.x * u)).toBeGreaterThan((COUPLE_WIDTH / 2) * u)
    }
  })

  it('spreads the first guests across the whole floor', () => {
    const first = floorSpots(layoutWorld(12, 1512, 982)).slice(0, 12)
    const xs = first.map((p) => p.x)
    expect(Math.max(...xs) - Math.min(...xs)).toBeGreaterThan(0.8)
  })

  it('draws a crowd smaller, and brings people in along the entrance', () => {
    const layout = layoutWorld(6, 1512, 982)
    expect(crowdScale(layout, 10)).toBe(layout.scale)
    expect(crowdScale(layout, 500)).toBe(2)
    for (let id = 1; id < 40; id++) {
      expect(doorSpot(id).x).toBeGreaterThanOrEqual(0.4)
      expect(doorSpot(id).x).toBeLessThanOrEqual(0.6)
    }
  })

  it('brings as many demo guests as asked for', () => {
    const { snapshot } = createDemo(
      { title: 'T', names: ['a'], messages: ['m'] },
      3,
      undefined,
      300,
    )
    expect(snapshot.type === 'snapshot' && snapshot.guests).toHaveLength(300)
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

  it('moves a bubble that is up off something firm, if there is anywhere better', () => {
    const first = placeBubble(anchor, size, bounds, [])
    const held = { x: first.x - anchor.x, y: first.y - anchor.y }
    const couple = { x: 380, y: 260, width: 40, height: 30, weight: 60, firm: true }
    const moved = placeBubble(anchor, size, bounds, [], [couple], held)
    const clear =
      moved.x >= couple.x + couple.width ||
      moved.x + moved.width <= couple.x ||
      moved.y >= couple.y + couple.height ||
      moved.y + moved.height <= couple.y
    expect(clear).toBe(true)
    // nowhere is better, so it does not hop about
    const everywhere = { x: 0, y: 0, ...bounds, weight: 60, firm: true }
    expect(placeBubble(anchor, size, bounds, [], [everywhere], held)).toEqual(first)
  })

  it('never runs a tail across something firm where there is another place', () => {
    // the couple's names, with the speaker standing just below them
    const names = { x: 250, y: 200, width: 300, height: 40, weight: 60, firm: true }
    for (let x = 200; x <= 600; x += 10) {
      const speaker = { x, y: 270 }
      const above = placeBubble(speaker, size, bounds, [], [names], { x: -50, y: -150 })
      const from = {
        x: Math.max(above.x, Math.min(above.x + above.width, x)),
        y: Math.max(above.y, Math.min(above.y + above.height, speaker.y)),
      }
      expect(crosses(from, speaker, names), `${x}`).toBe(false)
    }
  })

  it('leaves a bubble where it is over a sliver: hopping would be worse', () => {
    const first = placeBubble(anchor, size, bounds, [])
    const held = { x: first.x - anchor.x, y: first.y - anchor.y }
    // three pixels of its right edge
    const edge = { x: first.x + first.width - 3, y: first.y, width: 40, height: 50 }
    expect(placeBubble(anchor, size, bounds, [edge], [], held)).toEqual(first)
    const firm = { ...edge, weight: 60, firm: true }
    expect(placeBubble(anchor, size, bounds, [], [firm], held)).toEqual(first)
  })

  it('cuts a long name with an ellipsis instead of squashing it', () => {
    const measure = (text: string) => [...text].length
    expect(truncate('Auntie May', 20, measure)).toBe('Auntie May')
    expect(truncate('Great Auntie Margaret', 8, measure)).toBe('Great A…')
    expect(truncate('喜喜喜喜喜', 3, measure)).toBe('喜喜…')
  })

  it('leaves out a name that would lie over someone else, unless they are active', () => {
    const tag = { text: 'a', x: 100, y: 100, width: 60 }
    const own = { x: 80, y: 40, width: 40, height: 60 }
    const inFront = { x: 70, y: 95, width: 60, height: 60 }
    expect(uncrowdedNames([tag, tag], [own, inFront], 16)).toHaveLength(1)
    expect(uncrowdedNames([tag, tag], [own, own], 16)).toHaveLength(2)
    expect(uncrowdedNames([{ ...tag, keep: true }, tag], [own, inFront], 16)).toHaveLength(2)
  })

  it('keeps the name of someone who just moved or spoke, however crowded', () => {
    const tag = { x: 100, y: 100, width: 60 }
    const crowd = [
      { ...tag, text: 'a' },
      { ...tag, text: 'b' },
      { ...tag, text: 'c' },
    ]
    expect(placeNames(crowd, 16).map((t) => t.text)).toEqual(['a', 'b'])
    const active = [...crowd, { ...tag, text: 'd', keep: true }, { ...tag, text: 'e', keep: true }]
    expect(placeNames(active, 16).map((t) => t.text)).toEqual(['d', 'e'])
  })
})

describe('the ready-made characters', () => {
  /** A repeatable stand-in for Math.random. */
  const seeded = (seed: number) => () => (seed = (seed * 48271) % 2147483647) / 2147483647

  it('are one of everyone, all in different skin tones and in looks a guest can pick', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const cast = characters(seeded(seed))
      expect(cast).toHaveLength(EVERYONE.length)
      expect(new Set(cast.map((avatar) => avatar.skinColor)).size).toBe(EVERYONE.length)
      for (const avatar of cast) {
        for (const part of ['hair', 'top', 'bottom', 'accessory'] as const) {
          expect(AVATAR_PARTS[part]).toContain(avatar[part])
        }
        expect(SKIN_PALETTE).toContain(avatar.skinColor)
        expect(HAIR_PALETTE).toContain(avatar.hairColor)
        expect(CLOTHES_PALETTE).toContain(avatar.topColor)
        expect(CLOTHES_PALETTE).toContain(avatar.bottomColor)
      }
    }
  })
})

describe('the ready-made wishes', () => {
  const templates = Object.keys(WISH_TEMPLATES) as (keyof typeof WISH_TEMPLATES)[]

  it('have words in both languages, no longer than an owner may write', () => {
    for (const [locale, most] of [
      [en, WISH_EN_MAX_LENGTH],
      [zh, WISH_ZH_MAX_LENGTH],
    ] as const) {
      const texts = templates.map((wish) => locale.guestbook.wish.ready[wish])
      expect(new Set(texts).size).toBe(templates.length)
      expect(most).toBeLessThanOrEqual(PUBLIC_TEXT_MAX_LENGTH)
      for (const text of texts) {
        expect(isBlank(text)).toBe(false)
        expect(textLength(text), text).toBeLessThanOrEqual(most)
      }
    }
  })

  it('begin with a standard six among them', () => {
    expect(templates).toEqual(expect.arrayContaining([...WISHES]))
    expect(templates).not.toContain('own')
    expect(templates).not.toContain('secret')
  })

  it('have a picture each, inside its own grid', () => {
    const others: IconName[] = ['own', 'secret', 'jump', 'arrow']
    for (const name of new Set([...Object.values(WISH_TEMPLATES), ...WISH_ICONS, ...others])) {
      const pixels = iconPixels(name)
      expect(pixels.length, name).toBeGreaterThan(5)
      for (const p of pixels) {
        expect(p.x >= 0 && p.x + p.w <= ICON_SIZE, name).toBe(true)
        expect(p.y >= 0 && p.y + p.h <= ICON_SIZE, name).toBe(true)
      }
    }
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

describe('table flowers', () => {
  it('gives each of 50 tables its own vase, the same every time', () => {
    const vases = Array.from({ length: 50 }, (_, table) => JSON.stringify(vasePixels(table)))
    expect(new Set(vases).size).toBe(50)
    expect(JSON.stringify(vasePixels(7))).toBe(vases[7])
  })

  it('stays inside its grid', () => {
    for (let table = 0; table < 50; table++) {
      for (const p of vasePixels(table)) {
        expect(p.x).toBeGreaterThanOrEqual(0)
        expect(p.y).toBeGreaterThanOrEqual(0)
        expect(p.x + p.w).toBeLessThanOrEqual(VASE_WIDTH)
        expect(p.y + p.h).toBeLessThanOrEqual(VASE_HEIGHT)
      }
    }
  })
})

describe('the way in', () => {
  it.each([
    [1, 1920, 1080],
    [12, 1512, 982],
    [50, 800, 1280],
  ])('has its arch over the door and clear of everyone standing (%i, %i×%i)', (n, w, h) => {
    const layout = layoutWorld(n, w, h)
    const { floor } = layout
    const arch = archBox(layout)
    for (let id = 1; id <= 60; id++) {
      const x = floor.x + doorSpot(id).x * floor.width
      expect(x).toBeGreaterThan(arch.x)
      expect(x).toBeLessThan(arch.x + arch.width)
    }
    for (const spot of floorSpots(layout)) {
      expect(floor.y + spot.y * floor.height).toBeLessThanOrEqual(arch.y)
    }
  })
})

describe('the garden', () => {
  it('repeats the same scattering and stays in range', () => {
    const values = Array.from({ length: 500 }, (_, n) => noise(n, 16))
    expect(values).toEqual(Array.from({ length: 500 }, (_, n) => noise(n, 16)))
    expect(Math.min(...values)).toBe(0)
    expect(Math.max(...values)).toBe(15)
  })

  it.each([
    [1, 1920, 1080],
    [50, 800, 1280],
  ])('keeps the rotunda on the stage, with sky over its dome (%i, %i×%i)', (n, w, h) => {
    const layout = layoutWorld(n, w, h)
    const { stage } = layout
    const box = pavilionBox(layout)
    expect(box.x).toBeGreaterThan(stage.x)
    expect(box.x + box.width).toBeLessThan(stage.x + stage.width)
    expect(box.y).toBeGreaterThan(stage.y + stage.height * 0.15)
    expect(box.y + box.height).toBeLessThanOrEqual(stage.y + stage.height)
  })

  it('finishes painting a screen a few pixels high', () => {
    const layout = layoutWorld(12, 400, 10)
    const { b } = recorder()
    paintGarden(b, layout, 200, 5)
    paintEntrance(b, layout, 200, 5)
  })

  it.each([
    [20, 1080, 1920],
    [20, 768, 2048],
    [30, 1366, 768],
    [1, 1920, 1080],
  ])('keeps the art grid fine and the vases small on any screen (%i, %i×%i)', (n, w, h) => {
    const layout = layoutWorld(n, w, h)
    expect(pixel(layout)).toBeLessThanOrEqual(3)
    for (const cell of layout.cells) {
      const vase = centrepiece(cell)
      expect(vase.width).toBeLessThanOrEqual(Math.max(14, tableRadius(cell).rx * 2))
    }
  })

  it.each([
    [1, 1920, 1080],
    [12, 1512, 982],
    [50, 800, 1280],
  ])('keeps guests off the painted hedges and borders (%i, %i×%i)', (n, w, h) => {
    const layout = layoutWorld(n, w, h)
    const { floor, entrance, scale } = layout
    const half = (PERSON.half - 1) * Math.min(scale, 3)
    const door = doorway(layout)
    // a sprite's edge stays this far in from the screen's edge, where the border is painted
    const edge = floor.x + floor.width * SIDE + 3 * pixel(layout)
    for (const spot of floorSpots(layout)) {
      const x = floor.x + spot.x * floor.width
      expect(x - half).toBeGreaterThanOrEqual(edge - 0.5)
      expect(x + half).toBeLessThanOrEqual(w - edge + 0.5)
    }
    // the ponds reach as far as they are painted, either side of the arch
    const [left, right] = solids(layout)
    expect(left.x + left.width).toBeCloseTo(door.from)
    expect(right.x).toBeCloseTo(door.to)
    expect(door.from).toBeGreaterThan(entrance.x)
    const arch = archBox(layout)
    expect(door.from).toBeLessThan(arch.x)
    expect(door.to).toBeGreaterThan(arch.x + arch.width)
  })
})

describe('the carpet', () => {
  it.each([
    [1, 1920, 1080],
    [12, 1512, 982],
    [50, 800, 1280],
    [12, 320, 568],
    [20, 2560, 720],
  ])('has nothing on it for the couple to part round (%i, %i×%i)', (n, w, h) => {
    const layout = layoutWorld(n, w, h)
    const { floor, scale } = layout
    const middle = floor.x + floor.width / 2
    const half = CARPET * pixel(layout)
    /** How far short of the carpet something stops; it is on the carpet below 0. */
    const clear = (from: number, to: number) => Math.max(middle - half - to, from - middle - half)

    for (const cell of layout.cells) {
      const { rx } = tableRadius(cell)
      expect(clear(cell.cx - rx, cell.cx + rx)).toBeGreaterThanOrEqual(0)
    }
    for (const area of solids(layout)) {
      expect(clear(area.x, area.x + area.width)).toBeGreaterThanOrEqual(0)
    }
    for (const { x } of lanterns(layout)) expect(clear(x, x)).toBeGreaterThan(0)
    const person = PERSON.half * Math.min(scale, 3)
    const barriers = walls(layout)
    for (const spot of floorSpots(layout)) {
      const x = floor.x + spot.x * floor.width
      expect(clear(x - person, x + person)).toBeGreaterThanOrEqual(-0.5)
      expect(barriers.some((wall) => inside(spot, wall))).toBe(false)
    }
  })

  it('walks round a wall that is in the way', () => {
    const wall = { x: 0.4, y: 0.4, width: 0.2, height: 0.2 }
    let at = { x: 0.5, y: 0.97 }
    const goal = { x: 0.55, y: 0.2 }
    for (let leg = 0; leg < 3; leg++) at = wayTo(at, goal, [wall])
    expect(at).toEqual(goal)
    expect(wayTo({ x: 0.5, y: 0.97 }, goal, [wall]).x).toBeGreaterThan(0.6)
  })
})

describe('a bubble tail', () => {
  const box = { x: 100, y: 100, width: 200, height: 60 }

  it('leaves from the side that faces the speaker', () => {
    expect(tailEdge(box, 200, 220)).toBe('bottom')
    expect(tailEdge(box, 200, 40)).toBe('top')
    expect(tailEdge(box, 40, 130)).toBe('left')
    expect(tailEdge(box, 360, 220)).toBe('right')
  })

  it('is left off when the bubble already covers its speaker, not drawn into the card', () => {
    expect(tailEdge(box, 200, 130)).toBeNull()
    expect(tailEdge(box, 100, 160)).toBeNull()
  })
})

describe('the small moving things', () => {
  it('moves only in whole art pixels', () => {
    const layout = layoutWorld(12, 1512, 982)
    const u = pixel(layout)
    const rects: number[][] = []
    const ctx = { fillStyle: '', fillRect: (...rect: number[]) => void rects.push(rect) }
    drawAmbient(
      ctx as unknown as CanvasRenderingContext2D,
      layout,
      { width: 1512, height: 982 },
      1234,
    )
    expect(rects.length).toBeGreaterThan(20)
    expect(rects.filter((rect) => rect.some((value) => value % u !== 0))).toEqual([])
  })
})

describe('tables and vases', () => {
  it('paints each wholly inside its own canvas, at any size', () => {
    const rects: number[][] = []
    const ctx = { fillStyle: '', fillRect: (...rect: number[]) => void rects.push(rect) }
    const context = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue(ctx as unknown as CanvasRenderingContext2D)
    const inside = (width: number, height: number) =>
      rects.every(([x, y, w, h]) => x >= 0 && y >= 0 && x + w <= width && y + h <= height)
    for (const [rx, ry] of [
      [3, 2],
      [12, 7],
      [30, 18],
    ]) {
      rects.length = 0
      const art = tableArt(rx, ry)!
      expect(rects.length).toBeGreaterThan(10)
      expect(inside(art.image.width, art.image.height), `${rx}×${ry}`).toBe(true)
    }
    for (let table = 0; table < 50; table++) {
      rects.length = 0
      const vase = vaseArt(table)!
      expect(inside(vase.width, vase.height), `vase ${table}`).toBe(true)
    }
    context.mockRestore()
  })
})

describe('a compact bubble', () => {
  const size = { width: 300, height: 100 }
  const bounds = { width: 1500, height: 1000 }
  const anchor = { x: 700, y: 600 }

  it('would rather cover a little than stray far from its speaker', () => {
    // a sliver of something right above the speaker, with clear room only well away from it
    const table = { x: 0, y: 590, width: 1500, height: 5, weight: 3 }
    const wall = { x: 0, y: 200, width: 1500, height: 300, weight: 3 }
    const box = placeBubble(anchor, size, bounds, [], [table, wall])
    expect(Math.abs(box.y - (anchor.y - size.height))).toBeLessThanOrEqual(size.height)
  })
})

/** A canvas context that only notes what is painted on it. */
function recorder() {
  const rects: [number, number, number, number][] = []
  const ctx = {
    fillStyle: '',
    fillRect: (...rect: [number, number, number, number]) => void rects.push(rect),
  }
  return { b: brush(ctx as unknown as CanvasRenderingContext2D), rects }
}

describe('the art grid', () => {
  it('steps an ellipse in whole rows and stops at its base', () => {
    const { b, rects } = recorder()
    b.oval('red', 10.4, 10, 6.5, 4, 11)
    expect(rects.map(([, y]) => y)).toEqual([6, 7, 8, 9, 10])
    expect(rects.every((rect) => rect.every(Number.isInteger))).toBe(true)
  })

  it.each([
    [1, 1920, 1080],
    [12, 1512, 982],
    [50, 800, 1280],
    [12, 320, 568],
  ])('paints the scene in whole art pixels (%i, %i×%i)', (n, w, h) => {
    const layout = layoutWorld(n, w, h)
    const u = pixel(layout)
    const { b, rects } = recorder()
    paintGarden(b, layout, Math.ceil(w / u), Math.ceil(h / u))
    paintEntrance(b, layout, Math.ceil(w / u), Math.ceil(h / u))
    expect(rects.length).toBeGreaterThan(1000)
    const bad = rects.filter(([x, y, wide, tall]) => {
      return ![x, y, wide, tall].every(Number.isInteger) || wide < 0 || tall < 0
    })
    expect(bad).toEqual([])
  })
})
