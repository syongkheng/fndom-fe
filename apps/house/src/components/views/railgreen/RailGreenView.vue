<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useToast } from '@shared/composables/useToast'
import FlatDetails from '@/components/house/railgreen/FlatDetails.vue'
import FlatPicker from '@/components/house/railgreen/FlatPicker.vue'
import SiteModel from '@/components/house/railgreen/SiteModel.vue'
import { useSunLabels } from '@/composables/useSunLabels'
import { railGreen } from '@/constants/railgreen/data'
import { ANNEX_URL, FLAT_FACTS, WAITING_MONTHS } from '@/constants/railgreen/facts'
import type { Phase } from '@/interfaces/RailGreen.model'
import { useHouseFacingStore } from '@/stores/houseFacing'
import type { StackKey } from '@/three/railgreen/scene'
import { directionOf } from '@/utilities/compass'
import { countByType, FLAT_TYPES, findStack, totalFlats } from '@/utilities/railGreen'
import { sunPosition } from '@/utilities/sun'
import { markWelcomed } from '@/utilities/welcome'

/** Public page: what Rail Green I & II is, in 3D, from HDB's published drawings and figures. */
const { t, locale } = useI18n()
const router = useRouter()
const toast = useToast()

// every block is treated alike: nothing is chosen until the visitor chooses it
const picked = ref<StackKey | null>(null)
const stack = computed(() =>
  picked.value ? findStack(picked.value.block, picked.value.unit) : undefined,
)
const exploring = ref(false)
/** False once the model turns out not to be drawable here: the words about it go too. */
const hasModel = ref(true)
const detailsBox = ref<HTMLElement>()

async function pickOnModel(key: StackKey) {
  picked.value = key
  if (exploring.value) return
  await nextTick()
  // on a phone the details are under the model
  detailsBox.value?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
}

function furnish() {
  const { block, unit } = picked.value!
  const facing = useHouseFacingStore()
  facing.setUnit(block, unit)
  markWelcomed()
  toast.success(
    t('house.railGreen.flat.furnished', {
      direction: t(`house.fengshui.directions.${directionOf(stack.value!.facing)}`),
    }),
  )
  void router.push('/')
}

const month = ref(new Date().getMonth() + 1)
const hour = ref(9)
const { months, clock, describe } = useSunLabels()
const time = computed(() => clock(hour.value))
const sun = computed(() => sunPosition(month.value, hour.value))

const counts = countByType()
const money = computed(
  () =>
    new Intl.NumberFormat(locale.value === 'zh' ? 'zh-SG' : 'en-SG', {
      style: 'currency',
      currency: 'SGD',
      maximumFractionDigits: 0,
    }),
)
const range = (from: number, to: number) => (from === to ? `${from}` : `${from}–${to}`)
const rows = computed(() =>
  FLAT_TYPES.map((type) => {
    const { area, price, colour } = FLAT_FACTS[type]
    return {
      type,
      colour,
      flats: counts[type],
      area: t('house.railGreen.facts.areaValue', { area: range(...area) }),
      price: price.map((n) => money.value.format(n)),
    }
  }),
)
const total = totalFlats().toLocaleString('en-SG')
const phases = computed(() =>
  ([1, 2] as Phase[]).map((phase) =>
    t('house.railGreen.facts.phase', {
      phase: 'I'.repeat(phase),
      blocks: railGreen.blocks
        .filter((b) => b.phase === phase)
        .map((b) => b.id)
        .join(locale.value === 'zh' ? '、' : ', '),
      months: WAITING_MONTHS[phase],
    }),
  ),
)
</script>

<template>
  <div class="rail-green">
    <header class="head">
      <h1>{{ t('house.railGreen.title') }}</h1>
      <p class="lead">{{ t('house.railGreen.lead') }}</p>
      <p class="soft">{{ t('house.railGreen.unofficial') }}</p>
    </header>

    <div class="estate">
      <section class="model" :aria-label="t('house.railGreen.model.title')">
        <SiteModel
          v-model:exploring="exploring"
          :selected="picked"
          :sun="sun"
          @pick="pickOnModel"
          @unavailable="hasModel = false"
        >
          <template #details>
            <FlatDetails
              v-if="picked && stack"
              :block="picked.block"
              :stack="stack"
              @furnish="furnish"
              @close="picked = null"
            />
          </template>
        </SiteModel>
      </section>

      <section class="find" aria-labelledby="find-title">
        <h2 id="find-title">{{ t('house.railGreen.pick.title') }}</h2>
        <p class="soft">{{ t(`house.railGreen.pick.${hasModel ? 'intro' : 'introNoModel'}`) }}</p>
        <FlatPicker v-model:picked="picked" />
        <div ref="detailsBox" aria-live="polite">
          <FlatDetails
            v-if="picked && stack && !exploring"
            :block="picked.block"
            :stack="stack"
            @furnish="furnish"
            @close="picked = null"
          />
          <p v-else-if="!picked" class="soft">{{ t('house.railGreen.pick.empty') }}</p>
        </div>
      </section>

      <section class="sunlight" aria-labelledby="sun-title">
        <h2 id="sun-title">{{ t('house.railGreen.sun.title') }}</h2>
        <div class="sun-controls">
          <label>
            <span>{{ t('house.fengshui.sun.month') }}</span>
            <select v-model.number="month" class="bp-btn" name="month">
              <option v-for="m in months" :key="m.value" :value="m.value">{{ m.label }}</option>
            </select>
          </label>
          <label class="hour">
            <span>{{ t('house.fengshui.sun.hour', { time }) }}</span>
            <input
              v-model.number="hour"
              type="range"
              name="hour"
              min="7"
              max="19"
              step="0.5"
              :aria-valuetext="time"
            />
          </label>
        </div>
        <p role="status">{{ describe(sun) }}</p>
        <p v-if="hasModel" class="soft">{{ t('house.railGreen.sun.note') }}</p>
      </section>

      <ul v-if="hasModel" class="legend" :aria-label="t('house.railGreen.model.legend')">
        <li v-for="row in rows" :key="row.type">
          <span class="swatch" :style="{ background: row.colour }" aria-hidden="true" />
          {{ t(`house.railGreen.types.${row.type}`) }}
        </li>
      </ul>
    </div>

    <section aria-labelledby="facts-title">
      <h2 id="facts-title">{{ t('house.railGreen.facts.title') }}</h2>
      <p>{{ t('house.railGreen.facts.summary') }}</p>
      <div class="bp-panel table">
        <table>
          <thead>
            <tr>
              <th scope="col">{{ t('house.railGreen.facts.type') }}</th>
              <th scope="col" class="num">{{ t('house.railGreen.facts.flats') }}</th>
              <th scope="col">{{ t('house.railGreen.facts.area') }}</th>
              <th scope="col">{{ t('house.railGreen.facts.price') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in rows" :key="row.type">
              <th scope="row">{{ t(`house.railGreen.types.${row.type}`) }}</th>
              <td class="num">{{ row.flats }}</td>
              <td>{{ row.area }}</td>
              <td>
                <span class="price">{{ row.price[0] }}–</span>
                <span class="price">{{ row.price[1] }}</span>
              </td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">{{ t('house.railGreen.facts.total') }}</th>
              <td class="num">{{ total }}</td>
              <td colspan="2" />
            </tr>
          </tfoot>
        </table>
      </div>
      <p class="soft">{{ t('house.railGreen.facts.priceNote') }}</p>
      <h3>{{ t('house.railGreen.facts.waiting') }}</h3>
      <ul class="plain">
        <li v-for="line in phases" :key="line">{{ line }}</li>
      </ul>
    </section>

    <section aria-labelledby="sources-title">
      <h2 id="sources-title">{{ t('house.railGreen.facts.sources') }}</h2>
      <ul class="plain">
        <li>
          <a class="hyperlink source" :href="railGreen.source" target="_blank" rel="noopener">
            {{ t('house.railGreen.facts.brochure') }}
          </a>
        </li>
        <li>
          <a class="hyperlink source" :href="ANNEX_URL" target="_blank" rel="noopener">
            {{ t('house.railGreen.facts.annex') }}
          </a>
        </li>
      </ul>
      <p class="soft">{{ t('house.railGreen.facts.drawn') }}</p>
    </section>

    <section class="cta bp-panel" aria-labelledby="cta-title">
      <h2 id="cta-title">{{ t('house.railGreen.cta.title') }}</h2>
      <p>{{ t('house.railGreen.cta.text') }}</p>
      <!-- whoever asks for the planner gets it, not the page that explains it -->
      <RouterLink class="bp-btn bp-btn--primary open" to="/" @click="markWelcomed">
        {{ t('house.railGreen.cta.open') }}
      </RouterLink>
    </section>
  </div>
</template>

<style scoped>
.rail-green {
  display: flex;
  flex-direction: column;
  gap: 32px;
  width: 100%;
  min-width: 0;
  max-width: 1100px;
  margin: 0 auto;
  padding: 16px 8px 48px;
  overflow-wrap: break-word;
}
/* the app's own red is only 3.7:1 as text on the page */
html:not(.dark) .rail-green {
  --color-primary: #d2361f;
  --hyperlink-color: var(--color-primary);
  --hyperlink-hover: #a82a17;
}
.head {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
h1 {
  font-size: 1.8rem;
  font-weight: 800;
  line-height: 1.2;
  color: var(--color-heading);
  text-wrap: balance;
}
h2 {
  margin-bottom: 8px;
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--color-heading);
}
h3 {
  margin: 16px 0 4px;
  font-size: 1.05rem;
  font-weight: 800;
  color: var(--color-heading);
}
.lead {
  font-size: 1.15rem;
  line-height: 1.5;
}
.soft {
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-text-secondary);
}
.estate {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-areas: 'model' 'find' 'sun' 'legend';
  align-items: start;
  gap: 24px;
}
.model {
  grid-area: model;
  min-width: 0;
}
.find {
  display: flex;
  grid-area: find;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}
.find h2 {
  margin: 0;
}
.sunlight {
  display: flex;
  grid-area: sun;
  flex-direction: column;
  gap: 8px;
}
.sunlight h2 {
  margin: 0;
}
.sun-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  gap: 16px;
}
.sun-controls label {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.sun-controls select {
  min-width: 160px;
  min-height: 44px;
}
.sun-controls .hour {
  flex: 1;
  min-width: 200px;
}
.hour input {
  width: 100%;
  min-height: 44px;
  accent-color: var(--color-primary);
}
.legend {
  display: flex;
  grid-area: legend;
  flex-wrap: wrap;
  gap: 8px 16px;
  padding: 0;
  list-style: none;
}
.legend li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
}
.swatch {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  border-radius: 4px;
}
.table {
  margin: 12px 0 8px;
  padding: 8px;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
}
th,
td {
  padding: 8px 4px;
  text-align: left;
  vertical-align: top;
}
tbody tr,
tfoot tr {
  border-top: 1px solid var(--color-divider);
}
thead th {
  color: var(--color-text-secondary);
  font-size: 12px;
}
.num {
  text-align: right;
}
.price {
  display: inline-block;
}
.plain {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 0;
  list-style: none;
}
.source {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
}
.cta {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 24px;
}
.cta h2 {
  margin: 0;
}
.open {
  display: inline-flex;
  align-items: center;
  min-height: 48px;
  padding: 8px 24px;
  font-size: 1.05rem;
  text-decoration: none;
}

@media (min-width: 900px) {
  h1 {
    font-size: 2.4rem;
  }
  .estate {
    grid-template-columns: minmax(0, 1fr) 320px;
    grid-template-areas:
      'model find'
      'sun find'
      'legend find';
    grid-template-rows: auto auto 1fr;
  }
}
</style>
