import { describe, expect, it } from 'vitest'
import { hdb5Room } from '@/constants/houseplan/floorplan'
import { catalogue, type PlacedItem } from '@/constants/houseplan/furniture'
import { couplesHome } from '@/constants/houseplan/presets'
import { layoutChecks, rayDistance, type CheckId } from '@/utilities/fengshui/layoutChecks'
import { findConflicts, clearanceIssues, wallRects } from '@/utilities/houseGeometry'
import { visibleWindows } from '@/utilities/windows'

const { walls, windows, mainDoor, toiletDoors, wallThickness } = hdb5Room

/** A catalogue piece at plan metres; rot 0 has its back to the north. */
function piece(catalogId: string, x: number, y: number, rot = 0): PlacedItem {
  const { id, w, d, h, name, category } = catalogue.find((c) => c.id === catalogId)!
  return { uid: `${id}-${x}-${y}`, catalogId: id, name, w, d, h, category, x, y, rot }
}

function check(id: CheckId, items: PlacedItem[], layout = walls) {
  return layoutChecks({
    items,
    walls: layout,
    windows: visibleWindows(windows, layout),
    mainDoor,
    toiletDoors,
    wallThickness,
  }).find((f) => f.id === id)!
}

describe('rays over the plan', () => {
  it('measure to what they hit and miss the rest', () => {
    expect(rayDistance([0, 0], [1, 0], [2, -1], [2, 1])).toBeCloseTo(2)
    expect(rayDistance([0, 0], [-1, 0], [2, -1], [2, 1])).toBeNull()
    expect(rayDistance([0, 5], [1, 0], [2, -1], [2, 1])).toBeNull()
    expect(rayDistance([0, 0], [1, 0], [2, 0], [3, 0])).toBeNull()
  })
})

describe('feng shui layout checks', () => {
  it('on an empty plan, can only judge the flat itself', () => {
    const status = (id: CheckId) => check(id, []).status
    // this flat's main door looks straight at the living room window
    expect(status('mainWindow')).toBe('flag')
    expect(status('toiletMain')).toBe('ok')
    for (const id of ['headWindow', 'footDoor', 'toiletBed', 'sofaBack', 'deskBack'] as const) {
      expect(status(id)).toBe('na')
    }
  })

  it('clears the main door when a tall piece stands in the way, not a low one', () => {
    // in the line from the door (x 2.35 to 3.35) to the window
    const shelves = [piece('bookshelf', 2.6, 4), piece('bookshelf', 3.2, 4)]
    expect(check('mainWindow', shelves).status).toBe('ok')
    expect(check('mainWindow', [piece('coffee', 2.8, 4)]).status).toBe('flag')
  })

  it('clears it when that window is walled up', () => {
    const noTop = walls.filter((w) => !(w.y1 === 0 && w.y2 === 0))
    const blank = { x1: 0, y1: 0, x2: 15.1, y2: 0, zBottom: 0, zTop: 2.6, kind: 'wall' as const }
    // a wall without the window: nothing to line up with
    expect(check('mainWindow', [], noTop).status).toBe('ok')
    expect(check('mainWindow', [], [...noTop, blank]).status).toBe('flag')
  })

  it('finds a headboard under a window', () => {
    // under the main bedroom's top window, head north
    const under = piece('queen', 13.4, 1.05)
    expect(check('headWindow', [under])).toMatchObject({ status: 'flag', uids: [under.uid] })
    // turned round, its head is 2 m from any window
    expect(check('headWindow', [piece('queen', 13.4, 1.05, 180)]).status).toBe('ok')
    // head against the side window
    expect(check('headWindow', [piece('queen', 14.05, 2.4, 90)]).status).toBe('flag')
  })

  it('finds a bed whose foot points at a door', () => {
    // in the main bedroom, foot towards the bedroom door in the west wall
    expect(check('footDoor', [piece('king', 13.5, 3.4, 90)]).status).toBe('flag')
    expect(check('footDoor', [piece('king', 14.1, 3.4, 180)]).status).toBe('ok')
  })

  it('finds a toilet door that looks at a bed, unless something tall is between', () => {
    const bed = piece('queen', 12.3, 1.5)
    expect(check('toiletBed', [bed])).toMatchObject({ status: 'flag', uids: [bed.uid] })
    const screen = piece('wardrobe', 12.3, 3.2)
    expect(check('toiletBed', [bed, screen]).status).toBe('ok')
  })

  it('looks behind a sofa for a wall', () => {
    const behind = (x: number, y: number, rot = 0) => check('sofaBack', [piece('sofa3', x, y, rot)])
    expect(behind(0.55, 2.4, 270).status).toBe('ok')
    expect(behind(1.7, 2.4)).toMatchObject({ status: 'flag', behind: 'open' })
    expect(behind(2.15, 0.55)).toMatchObject({ status: 'flag', behind: 'window' })
  })

  it('looks behind the chair at a desk', () => {
    const sit = (x: number, y: number, rot: number) => check('deskBack', [piece('desk', x, y, rot)])
    // facing east with the main bedroom door at the sitter's back
    expect(sit(12.6, 3.9, 90)).toMatchObject({ status: 'flag', behind: 'door' })
    // facing south with the study window at the back
    expect(sit(4.4, 1.4, 180)).toMatchObject({ status: 'flag', behind: 'window' })
    // facing the window instead: only open floor within reach behind
    expect(sit(4.4, 0.4, 0).status).toBe('ok')
    // facing a side wall, as in the sample home
    expect(sit(5.4, 1.4, 90).status).toBe('ok')
  })
})

describe('the sample home', () => {
  const items = couplesHome.items

  it('has nothing overlapping or too tight', () => {
    expect([...findConflicts(items, wallRects(hdb5Room))]).toEqual([])
    expect([...clearanceIssues(items, walls, wallThickness)]).toEqual([])
  })

  it('has one thing to look at: the main door and window, which the flat comes with', () => {
    const flagged = layoutChecks({ ...hdb5Room, items, windows })
      .filter((f) => f.status !== 'ok')
      .map((f) => f.id)
    expect(flagged).toEqual(['mainWindow'])
  })
})
