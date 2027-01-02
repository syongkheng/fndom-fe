import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { FACING_KEY } from '@/constants/houseplan/storageKeys'
import { useHouseFacingStore } from '@/stores/houseFacing'
import { fiveRoomBlocks } from '@/utilities/railGreen'

const [block] = fiveRoomBlocks()
const mirroredUnit = block.units.find((s) => s.mirrored)!
const fiveRoom = fiveRoomBlocks().flatMap((b) => b.units.map((s) => ({ ...s, block: b.id })))
const withSideWindow = fiveRoom.find((s) => s.sideWindow)!
const withoutSideWindow = fiveRoom.find((s) => !s.sideWindow)!

/** A store as a fresh page load would build it. */
function reload() {
  setActivePinia(createPinia())
  return useHouseFacingStore()
}

describe('which way the flat faces', () => {
  beforeEach(() => localStorage.clear())

  it('starts with nothing chosen and stores nothing', async () => {
    const store = reload()
    await nextTick()
    expect([store.choice, store.facing, store.mirrored]).toEqual([null, null, false])
    expect(localStorage.length).toBe(0)
  })

  it('takes a unit’s bearing and mirroring, and remembers only which unit', async () => {
    reload().setUnit(block.id, mirroredUnit.unit)
    await nextTick()
    expect(JSON.parse(localStorage.getItem(FACING_KEY)!)).toEqual({
      kind: 'unit',
      block: block.id,
      unit: mirroredUnit.unit,
    })
    const store = reload()
    expect(store.facing).toBe(mirroredUnit.facing)
    expect(store.mirrored).toBe(true)
  })

  it('ignores a unit the planner’s plan does not fit', () => {
    const store = reload()
    store.setUnit('30A', '277')
    store.setUnit('nope', '1')
    expect(store.choice).toBeNull()
  })

  it('takes a direction and a mirror image by hand, each leaving the other', () => {
    const store = reload()
    store.setMirrored(true)
    expect([store.facing, store.mirrored]).toEqual([null, true])
    store.setBearing(90)
    expect([store.facing, store.mirrored]).toEqual([90, true])
    store.setUnit(block.id, mirroredUnit.unit)
    store.setMirrored(false)
    expect([store.facing, store.mirrored]).toEqual([mirroredUnit.facing, false])
  })

  it('has the side window until a chosen unit turns out to be without it', () => {
    const store = reload()
    expect(store.sideWindow).toBe(true)
    store.setUnit(withoutSideWindow.block, withoutSideWindow.unit)
    expect(store.sideWindow).toBe(false)
    // set by hand from there, the flat keeps what the unit said
    store.setBearing(90)
    expect([store.choice?.kind, store.sideWindow]).toEqual(['manual', false])
    store.setSideWindow(true)
    expect([store.facing, store.sideWindow]).toEqual([90, true])

    store.setUnit(withSideWindow.block, withSideWindow.unit)
    store.setMirrored(!withSideWindow.mirrored)
    expect(store.sideWindow).toBe(true)
  })

  it('remembers a side window switched off by hand', async () => {
    reload().setSideWindow(false)
    await nextTick()
    expect(reload().sideWindow).toBe(false)
  })

  it('takes a direction saved before the side window was asked about to have one', () => {
    localStorage.setItem(FACING_KEY, '{"kind":"manual","bearing":90,"mirrored":true}')
    const store = reload()
    expect([store.facing, store.mirrored, store.sideWindow]).toEqual([90, true, true])
  })

  it('forgets on clear', async () => {
    const store = reload()
    store.setBearing(45)
    await nextTick()
    store.clear()
    await nextTick()
    expect(localStorage.getItem(FACING_KEY)).toBeNull()
  })

  it.each(['not json', '"north"', '{"kind":"unit","block":"30A","unit":"277"}', '{"kind":"x"}'])(
    'starts afresh from a saved value that makes no sense: %s',
    (saved) => {
      localStorage.setItem(FACING_KEY, saved)
      expect(reload().choice).toBeNull()
    },
  )
})
