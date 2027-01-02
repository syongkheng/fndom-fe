<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useHouseFacingStore } from '@/stores/houseFacing'
import { useHouseInsightsStore, type InsightsTab } from '@/stores/houseInsights'
import EightMansions from './EightMansions.vue'
import FacingChooser from './FacingChooser.vue'
import LayoutChecks from './LayoutChecks.vue'
import SunControls from './SunControls.vue'

/** Feng shui and sun, beside the plan (below it on a phone). It never blocks the plan. */
const emit = defineEmits<{ locate: [] }>()
const { t } = useI18n()
const store = useHouseInsightsStore()
const facing = useHouseFacingStore()

const TABS: InsightsTab[] = ['layout', 'mansions', 'sun']
/** Only the layout checks work without knowing which way the flat faces. */
const needsFacing = (tab: InsightsTab) => tab !== 'layout' && facing.facing === null
const shown = computed(() => (needsFacing(store.tab) ? 'layout' : store.tab))

// opened from the toolbar: keyboard and screen reader users land in the panel
const closeButton = ref<HTMLButtonElement>()
onMounted(() => closeButton.value?.focus({ preventScroll: true }))
</script>

<template>
  <aside class="insights" :aria-label="t('house.fengshui.title')" @keydown.esc.stop="store.open = false">
    <header class="head">
      <h2>{{ t('house.fengshui.title') }}</h2>
      <button
        ref="closeButton"
        type="button"
        class="bp-btn close"
        :aria-label="t('house.fengshui.close')"
        @click="store.open = false"
      >
        ×
      </button>
    </header>

    <div class="scroll">
      <p class="disclaimer">{{ t('house.fengshui.disclaimer') }}</p>
      <FacingChooser />

      <div class="tabs" role="group" :aria-label="t('house.fengshui.tabs.label')">
        <button
          v-for="tab in TABS"
          :key="tab"
          type="button"
          class="bp-btn"
          :class="{ 'is-active': shown === tab }"
          :aria-pressed="shown === tab"
          :disabled="needsFacing(tab)"
          :title="needsFacing(tab) ? t('house.fengshui.facing.first') : undefined"
          @click="store.tab = tab"
        >
          {{ t(`house.fengshui.tabs.${tab}`) }}
        </button>
      </div>
      <p v-if="facing.facing === null" class="why-off">{{ t('house.fengshui.facing.first') }}</p>

      <LayoutChecks v-if="shown === 'layout'" @locate="emit('locate')" />
      <EightMansions v-else-if="shown === 'mansions'" />
      <SunControls v-else />
    </div>
  </aside>
</template>

<style scoped>
.insights {
  display: flex;
  flex-direction: column;
  flex: 0 0 340px;
  min-height: 0;
  border-left: 1px solid var(--color-border);
  background: var(--color-background-soft);
  font-size: 14px;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 8px 8px 16px;
  border-bottom: 1px solid var(--color-divider);
}
h2 {
  font-size: 1rem;
  font-weight: 800;
  color: var(--color-heading);
}
.close {
  flex: none;
  width: 44px;
  min-height: 44px;
  padding: 0;
  font-size: 22px;
}
.scroll {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  padding: 12px 16px 24px;
}
.scroll > * {
  flex: none;
}
.disclaimer {
  color: var(--color-text-secondary);
  font-size: 13px;
}
.tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.tabs .bp-btn {
  flex: 1 1 auto;
  min-height: 44px;
}
.why-off {
  margin-top: -8px;
  color: var(--color-text-secondary);
  font-size: 13px;
}
@media (max-width: 759px) and (min-height: 501px) {
  /* a sheet under the plan: the plan shrinks, nothing covers it */
  .insights {
    flex: 0 1 52dvh;
    min-height: 170px;
    border-left: 0;
    border-top: 1px solid var(--color-border);
  }
  .head {
    padding-block: 0;
  }
}
@media (max-height: 500px) {
  /* beside the plan, leaving it some width on a narrow screen held sideways */
  .insights {
    flex-basis: min(340px, 55%);
  }
  .head {
    padding-block: 0;
  }
}
</style>
