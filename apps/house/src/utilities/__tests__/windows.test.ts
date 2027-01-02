import { describe, expect, it } from 'vitest'
import { hdb5Room, type Wall } from '@/constants/houseplan/floorplan'
import { couplesHome } from '@/constants/houseplan/presets'
import { footprint, rectsOverlap, type Rect } from '@/utilities/houseGeometry'
import { visibleWindows } from '@/utilities/windows'

const { windows, walls, wallThickness } = hdb5Room

const wall = (x1: number, y1: number, x2: number, y2: number, kind: Wall['kind'] = 'wall'): Wall => ({
  x1,
  y1,
  x2,
  y2,
  zBottom: 0,
  zTop: 2.6,
  kind,
})

describe('windows', () => {
  it('has the five along the top and the main bedroom’s side window', () => {
    expect(windows.map((w) => [w.x1, w.y1, w.x2, w.y2])).toEqual([
      [1.2, 0, 3.1, 0],
      [3.6, 0, 5.2, 0],
      [6.8, 0, 8.4, 0],
      [10, 0, 11.5, 0],
      [12.2, 0, 14.6, 0],
      [15.1, 1.7, 15.1, 3.1],
    ])
    for (const w of windows) expect(w.sill).toBeLessThan(w.head)
  })

  it('shows them all on the plan’s own walls', () => {
    expect(visibleWindows(windows, walls)).toEqual(windows)
  })

  it('leaves the side window out of a flat that has none', () => {
    expect(visibleWindows(windows, walls, false).map((w) => w.x1)).toEqual([1.2, 3.6, 6.8, 10, 12.2])
  })

  it('loses a window with its wall', () => {
    const noTop = walls.filter((w) => !(w.y1 === 0 && w.y2 === 0))
    expect(visibleWindows(windows, noTop).map((w) => w.x1)).toEqual([15.1])
  })

  it('keeps only what still has a wall under it', () => {
    const [top] = windows
    // a doorway cut out of the middle of the living room window
    const cut = [wall(0, 0, 1.8, 0), wall(1.8, 0, 2.6, 0, 'door'), wall(2.6, 0, 15.1, 0)]
    expect(visibleWindows([top], cut).map((w) => [w.x1, w.x2])).toEqual([
      [1.2, 1.8],
      [2.6, 3.1],
    ])
  })

  it('is whole again over two walls that meet, drawn either way round', () => {
    const [top] = windows
    const halves = [wall(2, 0, 0, 0), wall(2, 0, 15.1, 0)]
    expect(visibleWindows([top], halves)).toEqual([top])
  })

  it('needs a full wall: a parapet or a nearby parallel wall carries none', () => {
    const [top] = windows
    expect(visibleWindows([top], [wall(0, 0, 15.1, 0, 'parapet')])).toEqual([])
    expect(visibleWindows([top], [wall(0, 0.5, 15.1, 0.5)])).toEqual([])
  })
})

describe('the sample home', () => {
  it('stands nothing taller than the sill against a window', () => {
    // the strip of floor in front of each window
    const inFront = windows.map((w): Rect & { sill: number } => {
      const inner = wallThickness / 2
      const across = [inner, inner + 0.3].map((d) => [-w.out[0] * d, -w.out[1] * d])
      const xs = across.flatMap(([dx]) => [w.x1 + dx, w.x2 + dx])
      const ys = across.flatMap(([, dy]) => [w.y1 + dy, w.y2 + dy])
      return {
        x0: Math.min(...xs),
        y0: Math.min(...ys),
        x1: Math.max(...xs),
        y1: Math.max(...ys),
        sill: w.sill,
      }
    })
    const blocking = couplesHome.items
      .filter((item) => inFront.some((s) => item.h > s.sill && rectsOverlap(footprint(item), s)))
      .map((item) => `${item.catalogId} at ${item.x}, ${item.y}`)
    expect(blocking).toEqual([])
  })
})
