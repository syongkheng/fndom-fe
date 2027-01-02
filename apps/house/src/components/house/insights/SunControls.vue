<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useHouseInsightsStore } from '@/stores/houseInsights'
import { useHousePlanStore } from '@/stores/housePlan'
import { useSunLabels } from '@/composables/useSunLabels'

/** Pick a month and a time; the sunlit floor is drawn on the plan. */
const { t, locale } = useI18n()
const store = useHousePlanStore()
const insights = useHouseInsightsStore()
const { months, clock, describe } = useSunLabels()

const time = computed(() => clock(insights.hour))
const position = computed(() => describe(insights.sun))
const lit = computed(() => {
  const ids = [...new Set(insights.patches.map((p) => p.window.room))]
  if (!ids.length) return t('house.fengshui.sun.none')
  const rooms = ids.map((id) => t(store.plan.rooms.find((r) => r.id === id)!.nameKey))
  return t('house.fengshui.sun.lit', { rooms: rooms.join(locale.value === 'zh' ? '、' : ', ') })
})
</script>

<template>
  <div class="sun">
    <p class="intro">{{ t('house.fengshui.sun.intro') }}</p>
    <label class="month">
      <span>{{ t('house.fengshui.sun.month') }}</span>
      <select v-model.number="insights.month" class="bp-btn">
        <option v-for="m in months" :key="m.value" :value="m.value">{{ m.label }}</option>
      </select>
    </label>
    <label class="hour">
      <span>{{ t('house.fengshui.sun.hour', { time }) }}</span>
      <input
        v-model.number="insights.hour"
        type="range"
        min="7"
        max="19"
        step="0.5"
        :aria-valuetext="time"
      />
    </label>
    <div class="result" role="status">
      <p>{{ position }}</p>
      <p v-if="insights.sun.altitude > 0" class="lit">{{ lit }}</p>
    </div>
    <p class="intro">{{ t('house.fengshui.sun.note') }}</p>
  </div>
</template>

<style scoped>
.sun,
.result {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.intro {
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 1.5;
}
.month {
  display: flex;
  align-items: center;
  gap: 12px;
}
.month select {
  flex: 1;
  min-height: 44px;
}
.hour {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.hour input {
  width: 100%;
  min-height: 44px;
  accent-color: var(--color-primary);
}
.lit {
  font-weight: 700;
  color: var(--color-heading);
}
</style>
