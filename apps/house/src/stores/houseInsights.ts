import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useHouseFacingStore } from '@/stores/houseFacing'
import { useHousePlanStore } from '@/stores/housePlan'
import { planDirection } from '@/utilities/compass'
import { sittingOf, starsOf, type Star } from '@/utilities/fengshui/eightMansions'
import { floorSectors } from '@/utilities/fengshui/sectors'
import { sunPatches, sunPosition } from '@/utilities/sun'
import { visibleWindows } from '@/utilities/windows'

export type InsightsTab = 'layout' | 'mansions' | 'sun'

/** The feng shui and sun panel: what is open, and what it draws on the plan. Nothing here is saved. */
export const useHouseInsightsStore = defineStore('houseInsights', () => {
  const planStore = useHousePlanStore()
  const facingStore = useHouseFacingStore()

  const open = ref(false)
  const tab = ref<InsightsTab>('layout')
  const showSectors = ref(false)
  const month = ref(new Date().getMonth() + 1)
  const hour = ref(9)

  const windows = computed(() => visibleWindows(planStore.plan.windows, planStore.walls))

  const sun = computed(() => sunPosition(month.value, hour.value))
  const patches = computed(() => {
    const { facing, mirrored } = facingStore
    if (facing === null) return []
    const { daylight, wallThickness } = planStore.plan
    return sunPatches(windows.value, daylight, sun.value, facing, mirrored, wallThickness)
  })

  const sectors = computed<{ sector: ReturnType<typeof floorSectors>[number]; star: Star }[]>(() => {
    const { facing, mirrored } = facingStore
    if (facing === null) return []
    const stars = starsOf(sittingOf(facing).kua)
    return floorSectors(planStore.plan.outline, facing, mirrored).map((sector) => ({
      sector,
      star: stars[sector.direction],
    }))
  })

  /** What the 3D plan draws for the panel; nothing while it is closed. */
  const overlay = computed(() => {
    const { facing, mirrored } = facingStore
    const showing = open.value && !planStore.readOnly && facing !== null
    return {
      north: showing ? planDirection(0, facing, mirrored) : null,
      sectors: showing && tab.value === 'mansions' && showSectors.value ? sectors.value : [],
      sun: showing && tab.value === 'sun' ? patches.value.flatMap((p) => p.polygons) : [],
    }
  })

  return { open, tab, showSectors, month, hour, windows, sun, patches, sectors, overlay }
})
