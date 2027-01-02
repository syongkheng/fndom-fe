<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useHouseFacingStore } from '@/stores/houseFacing'
import { bearingOf, DIRECTIONS, directionOf } from '@/utilities/compass'
import { fiveRoomBlocks } from '@/utilities/railGreen'

/** Which way the flat faces and whether it is the mirror image: by Rail Green unit, or by hand. */
const { t } = useI18n()
const facing = useHouseFacingStore()
const blocks = fiveRoomBlocks()

const chosenBlock = () => (facing.choice?.kind === 'unit' ? facing.choice.block : '')
/** the block picked in the list; a unit of it still has to be chosen */
const block = ref(chosenBlock())
watch(
  () => facing.choice,
  () => (block.value = chosenBlock()),
)
const units = computed(() => blocks.find((b) => b.id === block.value)?.units ?? [])
const unit = computed(() =>
  facing.choice?.kind === 'unit' && facing.choice.block === block.value ? facing.choice.unit : '',
)
const handBearing = computed(() =>
  facing.choice?.kind === 'manual' ? String(facing.choice.bearing ?? '') : '',
)

const directionName = (bearing: number) => t(`house.fengshui.directions.${directionOf(bearing)}`)
const result = computed(() => {
  if (facing.facing === null) {
    return t(`house.fengshui.facing.${facing.mirrored ? 'noneMirrored' : 'none'}`)
  }
  return t(`house.fengshui.facing.${facing.mirrored ? 'resultMirrored' : 'result'}`, {
    direction: directionName(facing.facing),
    degrees: Math.round(facing.facing),
  })
})

const valueOf = (e: Event) => (e.target as HTMLSelectElement).value
function pickUnit(e: Event) {
  const value = valueOf(e)
  if (value) facing.setUnit(block.value, value)
}
function pickDirection(e: Event) {
  const value = valueOf(e)
  facing.setBearing(value === '' ? null : Number(value))
}
const setMirrored = (e: Event) => facing.setMirrored((e.target as HTMLInputElement).checked)
</script>

<template>
  <section class="facing" aria-labelledby="facing-title">
    <h3 id="facing-title">{{ t('house.fengshui.facing.title') }}</h3>
    <p class="note">{{ t('house.fengshui.facing.note') }}</p>

    <fieldset>
      <legend>{{ t('house.fengshui.facing.unitLegend') }}</legend>
      <label>
        <span>{{ t('house.fengshui.facing.block') }}</span>
        <select v-model="block" class="bp-btn">
          <option value="" disabled>{{ t('house.fengshui.facing.blockPrompt') }}</option>
          <option v-for="b in blocks" :key="b.id" :value="b.id">{{ b.id }}</option>
        </select>
      </label>
      <label>
        <span>{{ t('house.fengshui.facing.unit') }}</span>
        <select class="bp-btn" :value="unit" :disabled="!block" @change="pickUnit">
          <option value="" disabled>{{ t('house.fengshui.facing.unitPrompt') }}</option>
          <option v-for="s in units" :key="s.unit" :value="s.unit">
            {{
              t('house.fengshui.facing.unitOption', {
                unit: s.unit,
                direction: directionName(s.facing),
              })
            }}
          </option>
        </select>
      </label>
    </fieldset>

    <fieldset>
      <legend>{{ t('house.fengshui.facing.handLegend') }}</legend>
      <label>
        <span>{{ t('house.fengshui.facing.direction') }}</span>
        <select class="bp-btn" :value="handBearing" @change="pickDirection">
          <option value="">{{ t('house.fengshui.facing.directionPrompt') }}</option>
          <option v-for="d in DIRECTIONS" :key="d" :value="String(bearingOf(d))">
            {{
              t('house.fengshui.facing.directionOption', {
                direction: t(`house.fengshui.directions.${d}`),
                degrees: bearingOf(d),
              })
            }}
          </option>
        </select>
      </label>
      <label class="check">
        <input type="checkbox" :checked="facing.mirrored" @change="setMirrored" />
        <span>{{ t('house.fengshui.facing.mirrored') }}</span>
      </label>
    </fieldset>

    <div class="result">
      <p role="status">{{ result }}</p>
      <button v-if="facing.choice" type="button" class="bp-btn" @click="facing.clear()">
        {{ t('house.fengshui.facing.clear') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.facing {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
h3 {
  font-size: 0.95rem;
  font-weight: 800;
  color: var(--color-heading);
}
.note {
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 1.5;
}
fieldset {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  border: 0;
  min-width: 0;
}
legend {
  padding: 0 0 4px;
  font-weight: 700;
  color: var(--color-heading);
}
label {
  display: grid;
  grid-template-columns: 56px minmax(0, 1fr);
  align-items: center;
  gap: 8px;
}
select {
  width: 100%;
  min-width: 0;
  min-height: 44px;
}
.check {
  display: flex;
  min-height: 44px;
}
.check input {
  width: 20px;
  height: 20px;
  flex: none;
  accent-color: var(--color-primary);
}
.result {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}
.result p {
  font-weight: 700;
  color: var(--color-heading);
}
.result .bp-btn {
  flex: none;
  min-height: 44px;
}
</style>
