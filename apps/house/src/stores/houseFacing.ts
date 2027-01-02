import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'
import { FACING_KEY } from '@/constants/houseplan/storageKeys'
import { normalizeBearing } from '@/utilities/compass'
import { findStack } from '@/utilities/railGreen'

/** The ways one flat of the plan differs from another, apart from which way it faces. */
export interface FlatShape {
  mirrored: boolean
  /** the main bedroom has a window in its side wall */
  sideWindow: boolean
}

/** What the visitor told us about their flat: a Rail Green 5-room unit, or a direction set by hand. */
export type FacingChoice =
  | { kind: 'unit'; block: string; unit: string }
  | ({ kind: 'manual'; bearing: number | null } & FlatShape)

/** The stack behind a choice, if it is one the planner's floor plan fits. */
function fiveRoom(block: unknown, unit: unknown) {
  if (typeof block !== 'string' || typeof unit !== 'string') return null
  const stack = findStack(block, unit)
  return stack?.type === '5r' ? stack : null
}

/** What was saved, if it still makes sense. */
function read(text: string | null): FacingChoice | null {
  const raw = JSON.parse(text ?? 'null') as Record<string, unknown> | null
  if (raw?.kind === 'unit') {
    return fiveRoom(raw.block, raw.unit)
      ? { kind: 'unit', block: raw.block as string, unit: raw.unit as string }
      : null
  }
  if (raw?.kind === 'manual') {
    const bearing = typeof raw.bearing === 'number' && Number.isFinite(raw.bearing)
    return {
      kind: 'manual',
      bearing: bearing ? normalizeBearing(raw.bearing as number) : null,
      mirrored: raw.mirrored === true,
      sideWindow: raw.sideWindow !== false,
    }
  }
  return null
}

/**
 * Kept in this browser only: never part of a layout or a request. A share link says no more than whether the
 * flat is mirrored and whether it lacks the side window.
 */
export const useHouseFacingStore = defineStore('houseFacing', () => {
  let saved: FacingChoice | null = null
  try {
    saved = read(localStorage.getItem(FACING_KEY))
  } catch {
    /* storage unavailable or corrupt: nothing chosen */
  }
  const choice = ref<FacingChoice | null>(saved)

  watch(choice, (value) => {
    try {
      if (value) localStorage.setItem(FACING_KEY, JSON.stringify(value))
      else localStorage.removeItem(FACING_KEY)
    } catch {
      /* storage unavailable: remembered until the page is closed */
    }
  })

  const unit = computed(() =>
    choice.value?.kind === 'unit' ? fiveRoom(choice.value.block, choice.value.unit) : null,
  )
  /** Compass bearing of the living room windows; null until the visitor says. */
  const facing = computed(() =>
    choice.value?.kind === 'manual' ? choice.value.bearing : (unit.value?.facing ?? null),
  )
  const mirrored = computed(() =>
    choice.value?.kind === 'manual' ? choice.value.mirrored : (unit.value?.mirrored ?? false),
  )
  /** Shown until the visitor's flat turns out to be without it. */
  const sideWindow = computed(() =>
    choice.value?.kind === 'manual' ? choice.value.sideWindow : (unit.value?.sideWindow ?? true),
  )

  function setUnit(block: string, unitNumber: string) {
    if (fiveRoom(block, unitNumber)) choice.value = { kind: 'unit', block, unit: unitNumber }
  }

  /** Setting one thing by hand keeps the others as they were (also when they came from a unit). */
  function byHand(change: Partial<{ bearing: number | null } & FlatShape>) {
    const now = { bearing: facing.value, mirrored: mirrored.value, sideWindow: sideWindow.value }
    choice.value = { kind: 'manual', ...now, ...change }
  }
  const setBearing = (bearing: number | null) => byHand({ bearing })
  const setMirrored = (on: boolean) => byHand({ mirrored: on })
  const setSideWindow = (on: boolean) => byHand({ sideWindow: on })

  function clear() {
    choice.value = null
  }

  return {
    choice,
    facing,
    mirrored,
    sideWindow,
    setUnit,
    setBearing,
    setMirrored,
    setSideWindow,
    clear,
  }
})
