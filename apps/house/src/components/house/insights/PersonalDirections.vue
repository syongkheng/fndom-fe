<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { DIRECTIONS } from '@/utilities/compass'
import {
  GOOD_STARS,
  groupOf,
  personalKua,
  starsOf,
  type Gender,
  type Kua,
} from '@/utilities/fengshui/eightMansions'

/**
 * Optional: the visitor's own number. The birth year and gender live only in this component: they are
 * never stored, put in a URL or a layout, logged or sent, and they are gone when it closes. There is no
 * form around the fields, so the browser has nothing to submit or remember.
 */
const props = defineProps<{ home: Kua }>()
const { t } = useI18n()

const FIRST_YEAR = 1901
const thisYear = new Date().getFullYear()
const year = ref('')
const beforeLichun = ref(false)
const gender = ref<Gender | null>(null)

const validYear = computed(() => {
  const n = Number(year.value)
  return /^\d{4}$/.test(year.value) && n >= FIRST_YEAR && n <= thisYear ? n : null
})
const kua = computed(() =>
  validYear.value && gender.value
    ? personalKua(validYear.value, beforeLichun.value, gender.value)
    : null,
)
const best = computed(() => {
  if (!kua.value) return []
  const stars = starsOf(kua.value)
  return GOOD_STARS.map((star) => ({ star, direction: DIRECTIONS.find((d) => stars[d] === star)! }))
})
</script>

<template>
  <section class="personal" aria-labelledby="personal-title">
    <h4 id="personal-title">{{ t('house.fengshui.personal.title') }}</h4>
    <p class="note">{{ t('house.fengshui.personal.privacy') }}</p>

    <label class="year">
      <span>{{ t('house.fengshui.personal.year') }}</span>
      <input
        v-model.trim="year"
        type="text"
        inputmode="numeric"
        maxlength="4"
        autocomplete="off"
      />
    </label>
    <p v-if="year.length === 4 && !validYear" class="error" role="alert">
      {{ t('house.fengshui.personal.invalid', { max: thisYear }) }}
    </p>
    <label class="check">
      <input v-model="beforeLichun" type="checkbox" />
      <span>{{ t('house.fengshui.personal.before') }}</span>
    </label>
    <p class="note">{{ t('house.fengshui.personal.near') }}</p>

    <fieldset>
      <legend>{{ t('house.fengshui.personal.gender') }}</legend>
      <label v-for="g in ['male', 'female'] as const" :key="g" class="check">
        <input v-model="gender" type="radio" name="kua-gender" :value="g" />
        <span>{{ t(`house.fengshui.personal.${g}`) }}</span>
      </label>
    </fieldset>

    <div v-if="kua" class="result" role="status">
      <p class="number">
        {{
          t('house.fengshui.personal.result', {
            kua,
            trigram: t(`house.fengshui.trigrams.k${kua}`),
            group: t(`house.fengshui.personal.groups.${groupOf(kua)}`),
          })
        }}
      </p>
      <p>
        {{
          t(`house.fengshui.personal.${groupOf(kua) === groupOf(props.home) ? 'same' : 'differ'}`)
        }}
      </p>
      <ul>
        <li v-for="b in best" :key="b.star">
          {{ t(`house.fengshui.directions.${b.direction}`) }} ·
          {{ t(`house.fengshui.stars.${b.star}.name`) }}
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.personal {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-top: 8px;
  border-top: 1px solid var(--color-divider);
}
h4 {
  font-size: 0.9rem;
  font-weight: 800;
  color: var(--color-heading);
}
.note {
  color: var(--color-text-secondary);
  font-size: 13px;
  line-height: 1.5;
}
.year {
  display: flex;
  align-items: center;
  gap: 12px;
}
.year input {
  width: 96px;
  min-height: 44px;
  padding: 4px 12px;
  border: 1px solid var(--color-border);
  border-radius: 12px;
  background: var(--color-background);
  color: var(--color-heading);
  font: inherit;
  font-size: 16px; /* smaller makes an iPhone zoom in on focus */
}
.error {
  color: var(--color-danger);
  font-size: 13px;
}
fieldset {
  display: flex;
  flex-wrap: wrap;
  gap: 0 24px;
  margin: 0;
  padding: 0;
  border: 0;
}
legend {
  font-size: 13px;
}
.check {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 44px; /* the Chinese 男 and 女 are narrower than a finger */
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
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
}
.number {
  font-weight: 700;
  color: var(--color-heading);
}
ul {
  margin: 0;
  padding-left: 18px;
}
</style>
