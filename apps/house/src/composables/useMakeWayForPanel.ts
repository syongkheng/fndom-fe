import { watch, type Ref } from 'vue'
import { useHouseInsightsStore } from '@/stores/houseInsights'

/**
 * A list in a corner of the plan folds away while the feng shui panel takes part of the width, so the
 * two don't cover the plan between them, and comes back when the panel closes. It can still be opened.
 */
export function useMakeWayForPanel(open: Ref<boolean>) {
  const insights = useHouseInsightsStore()
  let before: boolean | null = null
  watch(
    () => insights.open,
    (panel) => {
      if (panel) {
        before = open.value
        open.value = false
      } else if (before !== null) {
        open.value = before
        before = null
      }
    },
    { immediate: true },
  )
}
