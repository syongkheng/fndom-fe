<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useHousePlanStore } from '@/stores/housePlan'
import { useHouseLayoutsStore } from '@/stores/houseLayouts'
import { useHouseInsightsStore } from '@/stores/houseInsights'

const { t } = useI18n()
const store = useHousePlanStore()
const layouts = useHouseLayoutsStore()
const insights = useHouseInsightsStore()

/** Blank plan: point at the two ways to start. Hidden while a tool, dialog or the panel owns the canvas. */
const showEmpty = computed(
  () =>
    !store.items.length &&
    !store.wallTool &&
    !store.measuring &&
    !store.builder &&
    !layouts.dialogOpen &&
    !insights.open,
)
const tips = ['resize', 'rotate', 'menu', 'snap', 'help'] as const
</script>

<template>
  <div v-if="showEmpty" class="empty" role="status">
    <div class="card bp-panel">
      <strong>{{ t('house.empty.title') }}</strong>
      <p>{{ t('house.empty.body') }}</p>
      <button type="button" class="bp-btn" @click="layouts.detach(); store.loadSample()">{{ t('house.tools.samplePlan') }}</button>
    </div>
  </div>

  <aside v-if="!store.tipsSeen" class="tips bp-panel" role="note">
    <strong>{{ t('house.tips.title') }}</strong>
    <ul>
      <li v-for="k in tips" :key="k">{{ t(`house.tips.${k}`) }}</li>
    </ul>
    <button type="button" class="bp-btn small" @click="store.dismissTips()">{{ t('house.tips.dismiss') }}</button>
  </aside>
</template>

<style scoped>
.empty {
  position: absolute;
  inset: 0;
  display: grid;
  grid-template: minmax(0, 1fr) / minmax(0, 1fr); /* so the card can be held to the plan area's height */
  place-items: center;
  pointer-events: none;
  z-index: 4;
}
.card {
  pointer-events: auto;
  max-width: 320px;
  max-height: 100%; /* never down over the line under the plan */
  overflow-y: auto;
  padding: 18px 20px;
  text-align: center;
  background: var(--color-background-soft);
  display: flex;
  flex-direction: column;
  gap: 8px;
  align-items: center;
}
.card p {
  margin: 0;
  font-size: 13px;
  color: var(--color-text-secondary);
}
.tips {
  position: absolute;
  left: 8px;
  bottom: 8px;
  z-index: 5;
  display: flex;
  flex-direction: column;
  max-height: calc(100% - 16px); /* never up over the toolbar: the list scrolls, the button stays */
  max-width: 290px;
  padding: 12px 14px;
  background: var(--color-background-soft);
  font-size: 12px;
}
.tips ul {
  min-height: 0;
  overflow-y: auto;
  margin: 6px 0 10px;
  padding-left: 16px;
  line-height: 1.5;
}
.tips .small {
  flex: none;
  align-self: flex-start;
}
.small {
  min-height: 28px;
  padding: 4px 12px;
}
/* on a phone held sideways there is room for the card's title and button */
@media (max-height: 380px) {
  .card {
    padding-block: 10px;
  }
  .card p {
    display: none;
  }
}
@media (max-width: 760px) {
  .tips {
    display: none; /* no room next to the plan on a phone; the ? sheet has the same list */
  }
}
</style>
