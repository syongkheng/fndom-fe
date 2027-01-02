import { beforeEach, describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { DRAFT_KEY } from '@/constants/houseplan/storageKeys'
import { useHouseFacingStore } from '@/stores/houseFacing'
import { useHousePlanStore } from '@/stores/housePlan'

/** The planner with one piece selected at a known place. */
function planner(mirrored: boolean) {
  localStorage.clear()
  setActivePinia(createPinia())
  useHouseFacingStore().setMirrored(mirrored)
  const store = useHousePlanStore()
  store.addFromCatalogue('queen')
  store.dragTo(store.selectedId!, 5, 4)
  return { store, item: () => store.selected! }
}

describe('a mirrored flat', () => {
  beforeEach(() => localStorage.clear())

  it('moves the piece the way the arrow points on screen', () => {
    const plain = planner(false)
    plain.store.nudgeSelected(0.05, 0.05)
    expect([plain.item().x, plain.item().y]).toEqual([5.05, 4.05])

    const mirrored = planner(true)
    mirrored.store.nudgeSelected(0.05, 0.05)
    expect([mirrored.item().x, mirrored.item().y]).toEqual([4.95, 4.05])
  })

  it('turns clockwise on screen, which is anticlockwise in the stored plan', () => {
    const { store, item } = planner(true)
    store.rotateSelected()
    expect(item().rot).toBe(270)
    expect(store.screenRot(item().rot)).toBe(90)
    store.rotateBy(15)
    expect(item().rot).toBe(255)
    expect(store.screenRot(item().rot)).toBe(105)
    // the info bar's figure is the screen's
    store.setSelectedRotation(30)
    expect(item().rot).toBe(330)
    expect(store.screenRot(item().rot)).toBe(30)
  })

  it('steps copies down and to the right on screen', () => {
    const { store, item } = planner(true)
    store.copySelected(true)
    store.paste(null)
    expect([item().x, item().y]).toEqual([4.7, 4.3])
    store.duplicateSelected()
    expect([item().x, item().y]).toEqual([4.4, 4.6])
    // a paste at the pointer goes where the plan says the pointer is
    store.paste([8, 2])
    expect([item().x, item().y]).toEqual([8, 2])
  })

  it('stores the plan’s own coordinates', async () => {
    const { store } = planner(true)
    store.rotateSelected()
    await nextTick()
    const saved = JSON.parse(localStorage.getItem(DRAFT_KEY)!)
    expect(saved.items[0]).toMatchObject({ x: 5, y: 4, rot: 270 })
    expect(Object.keys(saved).sort()).toEqual(['custom', 'items', 'plan', 'version'])
  })

  it('shows a shared house as its link says, whatever the visitor’s own flat is', () => {
    for (const own of [false, true]) {
      for (const theirs of [false, true]) {
        const { store } = planner(own)
        store.viewShared(store.layoutData(), { mirrored: theirs, sideWindow: !theirs })
        expect(store.viewMirrored, `own ${own}, link ${theirs}`).toBe(theirs)
        expect(store.viewSideWindow).toBe(!theirs)
        expect(store.screenRot(90)).toBe(theirs ? 270 : 90)
        store.leaveShared()
        expect([store.viewMirrored, store.viewSideWindow]).toEqual([own, true])
        expect(useHouseFacingStore().mirrored).toBe(own)
      }
    }
  })
})
