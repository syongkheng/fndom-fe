<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { railGreen } from '@/constants/railgreen/data'
import type { StackKey } from '@/three/railgreen/scene'
import { findBlock } from '@/utilities/railGreen'

/** The way to every flat without the model. Nothing is chosen to begin with. */
const picked = defineModel<StackKey | null>('picked', { required: true })
const { t } = useI18n()

const block = ref('')
watch(
  picked,
  (key) => {
    if (key) block.value = key.block
  },
  { immediate: true },
)
const units = computed(() => findBlock(block.value)?.stacks ?? [])

function chooseBlock(id: string) {
  block.value = id
  picked.value = null
}
const chooseUnit = (unit: string) => {
  picked.value = unit ? { block: block.value, unit } : null
}
const valueOf = (e: Event) => (e.target as HTMLSelectElement).value
</script>

<template>
  <div class="picker">
    <label>
      <span>{{ t('house.railGreen.pick.block') }}</span>
      <select class="bp-btn" name="block" :value="block" @change="chooseBlock(valueOf($event))">
        <option value="" disabled>{{ t('house.railGreen.pick.blockPrompt') }}</option>
        <option v-for="b in railGreen.blocks" :key="b.id" :value="b.id">{{ b.id }}</option>
      </select>
    </label>
    <label>
      <span>{{ t('house.railGreen.pick.unit') }}</span>
      <select
        class="bp-btn"
        name="unit"
        :value="picked?.unit ?? ''"
        :disabled="!block"
        @change="chooseUnit(valueOf($event))"
      >
        <option value="" disabled>{{ t('house.railGreen.pick.unitPrompt') }}</option>
        <option v-for="s in units" :key="s.unit" :value="s.unit">
          {{
            t('house.railGreen.pick.unitOption', {
              unit: s.unit,
              type: t(`house.railGreen.types.${s.type}`),
            })
          }}
        </option>
      </select>
    </label>
  </div>
</template>

<style scoped>
.picker {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
label {
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr);
  align-items: center;
  gap: 12px;
}
select {
  min-width: 0;
  min-height: 44px;
}
</style>
