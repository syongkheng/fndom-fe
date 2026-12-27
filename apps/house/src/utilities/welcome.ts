import { DRAFT_KEY, TIPS_KEY } from '@/constants/houseplan/storageKeys'

/**
 * Whether `/` opens the planner or explains it first. A browser that has been in the planner goes
 * straight back to it.
 */
const WELCOMED_KEY = 'fndom-house-welcomed'

export function hasUsedPlanner(): boolean {
  try {
    return [WELCOMED_KEY, DRAFT_KEY, TIPS_KEY].some((key) => localStorage.getItem(key) !== null)
  } catch {
    // storage is blocked: nothing is remembered, so explain it every time
    return false
  }
}

export function markWelcomed(): void {
  try {
    localStorage.setItem(WELCOMED_KEY, '1')
  } catch {
    // storage is blocked: the planner still opens, and the next visit is explained again
  }
}
