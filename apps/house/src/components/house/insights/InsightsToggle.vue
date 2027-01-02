<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useHouseInsightsStore } from '@/stores/houseInsights'

/** Opens and closes the feng shui and sun panel. Where it stands is up to the parent. */
const { t } = useI18n()
const insights = useHouseInsightsStore()

// closing the panel hands focus back to whichever of these buttons is on screen
const button = ref<HTMLButtonElement>()
watch(
  () => insights.open,
  (open) => {
    if (!open) {
      void nextTick(() => button.value?.offsetParent && button.value.focus({ preventScroll: true }))
    }
  },
)
</script>

<template>
  <button
    ref="button"
    type="button"
    class="bp-btn insights-toggle"
    :class="{ 'is-active': insights.open }"
    :aria-pressed="insights.open"
    :aria-label="t('house.fengshui.button')"
    @click="insights.open = !insights.open"
  >
    <!-- a compass -->
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" />
      <path d="M15.5 8.5l-2 5-5 2 2-5z" />
    </svg>
    <span class="lbl">{{ t('house.fengshui.button') }}</span>
  </button>
</template>

<style scoped>
.insights-toggle {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 44px;
  min-height: 44px;
}
svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
</style>
