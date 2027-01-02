<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useHouseFacingStore } from '@/stores/houseFacing'
import { useHouseInsightsStore } from '@/stores/houseInsights'
import { useHousePlanStore } from '@/stores/housePlan'
import { DIRECTIONS, directionOf } from '@/utilities/compass'
import {
  BAD_STARS,
  GOOD_STARS,
  groupOf,
  sittingOf,
  starsOf,
  type Star,
} from '@/utilities/fengshui/eightMansions'
import { keyPlaces, sectorOf } from '@/utilities/fengshui/sectors'
import PersonalDirections from './PersonalDirections.vue'

/** The Eight Mansions reading of the home, from the side it faces. Shown only once that is chosen. */
const { t } = useI18n()
const store = useHousePlanStore()
const facing = useHouseFacingStore()
const insights = useHouseInsightsStore()

const bearing = computed(() => facing.facing ?? 0)
const sitting = computed(() => sittingOf(bearing.value))
const stars = computed(() => starsOf(sitting.value.kua))
const directionName = (d: string) => t(`house.fengshui.directions.${d}`)
const where = (star: Star) => DIRECTIONS.find((d) => stars.value[d] === star)!

const places = computed(() =>
  keyPlaces(store.plan).map((p) => {
    const direction = sectorOf(p.at, store.plan.outline, bearing.value, facing.mirrored)
    return { name: t(p.nameKey), direction, star: stars.value[direction] }
  }),
)
const lists = computed(() => [
  { key: 'good', stars: GOOD_STARS },
  { key: 'bad', stars: BAD_STARS },
])
</script>

<template>
  <div class="mansions">
    <p class="intro">{{ t('house.fengshui.mansions.intro') }}</p>
    <p class="sitting">
      {{
        t('house.fengshui.mansions.sitting', {
          facing: directionName(directionOf(bearing)),
          sitting: directionName(sitting.direction),
          trigram: t(`house.fengshui.trigrams.k${sitting.kua}`),
          group: t(`house.fengshui.mansions.groups.${groupOf(sitting.kua)}`),
        })
      }}
    </p>
    <p v-if="sitting.borderline" class="borderline">
      {{
        t('house.fengshui.mansions.borderline', { other: directionName(sitting.borderline) })
      }}
    </p>

    <label class="check">
      <input v-model="insights.showSectors" type="checkbox" />
      <span>{{ t('house.fengshui.mansions.showSectors') }}</span>
    </label>

    <section v-for="list in lists" :key="list.key" :class="list.key">
      <h4>{{ t(`house.fengshui.mansions.${list.key}`) }}</h4>
      <dl>
        <div v-for="star in list.stars" :key="star">
          <dt>{{ directionName(where(star)) }} · {{ t(`house.fengshui.stars.${star}.name`) }}</dt>
          <dd>{{ t(`house.fengshui.stars.${star}.meaning`) }}</dd>
        </div>
      </dl>
    </section>

    <section>
      <h4>{{ t('house.fengshui.mansions.places') }}</h4>
      <ul>
        <li v-for="p in places" :key="p.name">
          <span>{{ p.name }}</span>
          <span class="value">
            {{ directionName(p.direction) }} · {{ t(`house.fengshui.stars.${p.star}.name`) }}
          </span>
        </li>
      </ul>
      <p class="intro">{{ t('house.fengshui.mansions.placesNote') }}</p>
    </section>

    <PersonalDirections :home="sitting.kua" />
  </div>
</template>

<style scoped>
.mansions,
section,
dl {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
dl,
ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.intro {
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 1.5;
}
.sitting {
  font-weight: 700;
  color: var(--color-heading);
}
.borderline {
  padding: 8px 12px;
  border: 1px solid var(--el-color-warning, #e6a23c);
  border-radius: 12px;
  font-size: 13px;
}
.check {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
}
.check input {
  width: 20px;
  height: 20px;
  flex: none;
  accent-color: var(--color-primary);
}
h4 {
  font-size: 0.9rem;
  font-weight: 800;
  color: var(--color-heading);
}
dt {
  font-weight: 700;
  font-size: 13px;
  color: var(--color-heading);
}
dd {
  margin: 0;
  font-size: 13px;
  color: var(--color-text-secondary);
}
dl > div {
  padding-left: 12px;
  border-left: 3px solid var(--color-success);
}
.bad dl > div {
  border-left-color: var(--color-text-tertiary);
}
li {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 4px 12px;
  padding: 4px 0;
  font-size: 13px;
  border-bottom: 1px solid var(--color-divider);
}
.value {
  color: var(--color-text-secondary);
}
</style>
