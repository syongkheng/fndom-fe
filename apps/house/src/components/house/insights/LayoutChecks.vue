<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useHouseInsightsStore } from '@/stores/houseInsights'
import { useHousePlanStore } from '@/stores/housePlan'
import { layoutChecks, type Finding } from '@/utilities/fengshui/layoutChecks'

/** The rules of thumb this plan can check, worked out again whenever something moves. */
const emit = defineEmits<{ locate: [] }>()
const { t } = useI18n()
const store = useHousePlanStore()
const insights = useHouseInsightsStore()

const ORDER: Record<Finding['status'], number> = { flag: 0, ok: 1, na: 2 }
const findings = computed(() =>
  layoutChecks({
    items: store.items,
    walls: store.walls,
    windows: insights.windows,
    mainDoor: store.plan.mainDoor,
    toiletDoors: store.plan.toiletDoors,
    wallThickness: store.plan.wallThickness,
  }).sort((a, b) => ORDER[a.status] - ORDER[b.status]),
)

const text = (finding: Finding, key: string) => t(`house.fengshui.layout.checks.${finding.id}.${key}`)

/** Selects the next of the pieces at fault and asks the view to zoom to it. */
function show(uids: string[]) {
  const at = uids.indexOf(store.selectedId ?? '')
  store.select(uids[(at + 1) % uids.length])
  emit('locate')
}
</script>

<template>
  <div class="checks">
    <p class="intro">{{ t('house.fengshui.layout.intro') }}</p>
    <ul>
      <li v-for="f in findings" :key="f.id" :class="f.status" :data-check="f.id">
        <span class="badge">{{ t(`house.fengshui.layout.status.${f.status}`) }}</span>
        <h4>{{ text(f, 'title') }}</h4>
        <template v-if="f.status === 'flag'">
          <p>
            {{ text(f, 'why') }}
            <template v-if="f.behind">{{ text(f, `behind.${f.behind}`) }}</template>
          </p>
          <p>
            <b>{{ t('house.fengshui.layout.fix') }}</b> {{ text(f, 'fix') }}
          </p>
          <button v-if="f.uids.length" type="button" class="bp-btn" @click="show(f.uids)">
            {{ t('house.fengshui.layout.show') }}
          </button>
        </template>
        <p v-else>{{ text(f, f.status) }}</p>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.checks,
ul {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
ul {
  list-style: none;
  padding: 0;
  margin: 0;
}
.intro {
  color: var(--color-text-secondary);
  font-size: 13px;
}
li {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 8px 12px;
  border: 1px solid var(--color-divider);
  border-radius: 12px;
}
li.flag {
  border-color: var(--el-color-warning, #e6a23c);
}
h4 {
  font-size: 0.9rem;
  font-weight: 800;
  color: var(--color-heading);
}
p {
  font-size: 13px;
  line-height: 1.5;
}
li.ok p,
li.na p {
  color: var(--color-text-secondary);
}
.badge {
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid var(--color-border);
  font-size: 12px;
  font-weight: 700;
  color: var(--color-text-secondary);
}
.flag .badge {
  background: var(--el-color-warning, #e6a23c);
  border-color: transparent;
  color: #2b1b14;
}
.ok .badge {
  border-color: var(--color-success);
  color: var(--color-heading);
}
li .bp-btn {
  min-height: 44px;
}
</style>
