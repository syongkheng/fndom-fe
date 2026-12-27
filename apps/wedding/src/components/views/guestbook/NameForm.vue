<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ConsentCheckbox from '@shared/components/privacy/ConsentCheckbox.vue'
import { NICKNAME_MAX_LENGTH } from '@/constants/Guestbook'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { failureOf, useGuestbookGuestStore } from '@/stores/guestbookGuest'
import { isBlank, textLength } from '@/utilities/guestbook/text'
import GuestScene from './GuestScene.vue'

const props = defineProps<{ avatar: GuestbookAvatar }>()
const nickname = defineModel<string>({ required: true })
const emit = defineEmits<{ back: [] }>()
const { t } = useI18n()
const store = useGuestbookGuestStore()

/** What the character says: asks for the name, tells what is wrong with it, or is on their way. */
const ASKS = ['question', 'need', 'long', 'joining', 'full', 'failed', 'stale'] as const
const asks = ref<(typeof ASKS)[number]>('question')
const sending = ref(false)
const field = ref<{ focus: () => void } | null>(null)
watch(nickname, () => (asks.value = 'question'))
const consent = ref(false)
const consentMissing = ref(false)
watch(consent, () => (consentMissing.value = false))

async function submit() {
  if (sending.value) return
  const name = nickname.value.trim()
  if (isBlank(name) || textLength(name) > NICKNAME_MAX_LENGTH) {
    asks.value = isBlank(name) ? 'need' : 'long'
    await nextTick()
    return field.value?.focus()
  }
  consentMissing.value = !consent.value
  if (consentMissing.value) return
  sending.value = true
  asks.value = 'joining'
  try {
    await store.join(name, props.avatar)
  } catch (error) {
    const { code, typeOfError } = failureOf(error)
    const full = typeOfError === 'limit' && code === 'invalid_request_guests'
    asks.value = full ? 'full' : code === 'consent_required' ? 'stale' : 'failed'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <form class="step" novalidate @submit.prevent="submit">
    <GuestScene
      :avatar="avatar"
      :name="nickname.trim()"
      :room="ASKS.map((line) => t(`guestbook.join.${line}`))"
    >
      <h2>
        <label for="guest-name" :role="asks === 'question' ? undefined : 'alert'">
          {{ t(`guestbook.join.${asks}`) }}
        </label>
      </h2>
    </GuestScene>
    <el-input
      id="guest-name"
      ref="field"
      v-model="nickname"
      class="name-field"
      data-focus
      autocomplete="given-name"
      enterkeyhint="go"
      :placeholder="t('guestbook.join.placeholder')"
      :aria-invalid="asks === 'need' || asks === 'long'"
    />
    <ConsentCheckbox
      v-model="consent"
      class="name-consent"
      path="/guestbook/privacy"
      keypath="guestbook.join.consent"
      :error="consentMissing"
    />
    <button type="submit" class="bp-btn bp-btn--primary" :disabled="sending">
      {{ t('guestbook.join.submit') }}
    </button>
    <button type="button" class="bp-btn" @click="emit('back')">
      {{ t('guestbook.join.back') }}
    </button>
  </form>
</template>

<style scoped>
.name-field {
  height: auto;
}

/* main.css holds every field on a phone at 16px */
.step .name-field :deep(.el-input__inner) {
  height: 60px;
  font: 700 1.5rem var(--font-sans);
  font-size: 1.5rem !important;
}

/* the hint is quieter than a name */
.name-field :deep(.el-input__inner)::placeholder {
  color: var(--color-text-secondary);
  font-size: 1.125rem;
  font-weight: 400;
}

.name-field :deep(.el-input__wrapper:focus-within) {
  outline: 3px solid var(--color-primary);
  outline-offset: 2px;
}

.name-consent {
  font-size: 1rem;
  text-wrap: pretty;
}

/* on the smallest phones the agreement runs to four lines, so they sit a little closer */
@media (max-height: 600px) {
  .step .name-consent {
    line-height: 1.3;
  }
}
</style>
