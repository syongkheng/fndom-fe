<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import { FLAT_FACTS } from '@/constants/railgreen/facts'
import type { UnitStack } from '@/interfaces/RailGreen.model'
import { directionOf } from '@/utilities/compass'

/** One column of flats: what it is, which way it faces, and for a 5-room the way into the planner. */
const props = defineProps<{ block: string; stack: UnitStack }>()
const emit = defineEmits<{ furnish: []; close: [] }>()
const { t } = useI18n()
const reasonId = useId()

const facts = computed(() => FLAT_FACTS[props.stack.type])
const area = computed(() => {
  const [from, to] = facts.value.area
  return t('house.railGreen.flat.sizeValue', { area: from === to ? from : `${from}–${to}` })
})
const facing = computed(() =>
  t('house.railGreen.flat.facingValue', {
    direction: t(`house.fengshui.directions.${directionOf(props.stack.facing)}`),
    degrees: props.stack.facing,
  }),
)
const fits = computed(() => props.stack.type === '5r')
</script>

<template>
  <div class="flat bp-panel">
    <div class="head">
      <h3>{{ t('house.railGreen.flat.title', { block, unit: stack.unit }) }}</h3>
      <button
        type="button"
        class="bp-btn close"
        :aria-label="t('house.railGreen.flat.close')"
        @click="emit('close')"
      >
        ×
      </button>
    </div>
    <p class="type">
      <span class="swatch" :style="{ background: facts.colour }" aria-hidden="true" />
      {{ t(`house.railGreen.types.${stack.type}`) }}
    </p>
    <dl>
      <dt>{{ t('house.railGreen.flat.size') }}</dt>
      <dd>{{ area }}</dd>
      <dt>{{ t('house.railGreen.flat.floors') }}</dt>
      <dd>
        {{ t('house.railGreen.flat.floorsValue', { from: stack.floorFrom, to: stack.floorTo }) }}
      </dd>
      <dt>{{ t('house.railGreen.flat.facing') }}</dt>
      <dd>{{ facing }}</dd>
    </dl>
    <p v-if="stack.mirrored" class="note">{{ t('house.railGreen.flat.mirrored') }}</p>
    <button
      type="button"
      class="bp-btn bp-btn--primary furnish"
      :disabled="!fits"
      :aria-describedby="fits ? undefined : reasonId"
      @click="emit('furnish')"
    >
      {{ t('house.railGreen.flat.furnish') }}
    </button>
    <p v-if="!fits" :id="reasonId" class="note">{{ t('house.railGreen.flat.noPlan') }}</p>
  </div>
</template>

<style scoped>
.flat {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
h3 {
  font-size: 1.05rem;
  font-weight: 800;
  color: var(--color-heading);
}
.bp-btn {
  min-height: 44px;
}
.close {
  width: 44px;
  flex-shrink: 0;
  padding: 0;
  font-size: 20px;
}
.type {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
}
.swatch {
  width: 16px;
  height: 16px;
  flex-shrink: 0;
  border-radius: 4px;
}
dl {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 12px;
}
dt {
  color: var(--color-text-secondary);
}
.note {
  font-size: 13px;
  line-height: 1.5;
  color: var(--color-text-secondary);
}
</style>
