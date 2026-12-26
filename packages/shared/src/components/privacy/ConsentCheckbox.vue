<script lang="ts" setup>
import { useId } from 'vue'
import { useI18n } from 'vue-i18n'

/**
 * Explicit consent to have personal data stored: unticked until the person ticks it. The form that holds
 * it keeps its button enabled and sets `error` when it is pressed without a tick.
 */
withDefaults(
  defineProps<{
    /** Where the privacy policy is: guest pages use the one without chrome. */
    path?: string
    /** What is agreed to, with a `{policy}` slot for the link. */
    keypath?: string
    error?: boolean
  }>(),
  { path: '/privacy', keypath: 'consent.agree', error: false },
)
const checked = defineModel<boolean>({ required: true })
const { t } = useI18n()
const id = useId()
</script>

<template>
  <div class="consent">
    <!-- a press on a link inside a label opens the link and leaves the box as it is -->
    <label class="consent-row" :for="id">
      <input
        :id="id"
        v-model="checked"
        type="checkbox"
        class="consent-box"
        :aria-invalid="error"
        :aria-describedby="`${id}-note`"
      />
      <i18n-t :keypath="keypath" tag="span" scope="global">
        <template #policy>
          <a class="consent-link" :href="path" target="_blank" rel="noopener noreferrer">{{
            t('consent.policy')
          }}</a>
        </template>
      </i18n-t>
    </label>
    <p v-if="error" :id="`${id}-note`" class="consent-note consent-note--error" role="alert">
      {{ t('consent.required') }}
    </p>
    <p v-else :id="`${id}-note`" class="consent-note">{{ t('consent.withdraw') }}</p>
  </div>
</template>

<style scoped>
.consent {
  text-align: left;
  line-height: 1.4;
}

.consent-row {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  min-height: 44px;
  cursor: pointer;
}

.consent-box {
  flex: none;
  width: 24px;
  height: 24px;
  margin: 0;
  accent-color: var(--color-primary);
  cursor: pointer;
}

.consent-box[aria-invalid='true'] {
  outline: 2px solid var(--color-danger);
  outline-offset: 1px;
}

/* the theme's red is too faint for small text */
.consent-link {
  color: var(--color-heading);
  font-weight: 700;
  text-decoration: underline;
}

.consent-note {
  margin: 4px 0 0;
  padding-left: 32px;
  font-size: 0.8em;
  color: var(--color-text-secondary);
}

.consent-note--error {
  color: var(--color-danger);
  font-weight: 700;
}
</style>
