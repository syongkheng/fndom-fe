<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { isAxiosError } from 'axios'
import OtpInput from '@shared/components/common/OtpInput.vue'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'

/** The couple's way to their secret notes: a code is emailed to them, and typed in here. */
const COOLDOWN_SECONDS = 60
const CODE_LENGTH = 6

const ERRORS: Record<string, string> = {
  invalid_step_up_code: 'wrong',
  code_expired: 'expired',
  max_verify_attempts: 'tooManyTries',
  step_up_cooldown: 'cooldown',
  step_up_send_failed: 'sendFailed',
}

const props = defineProps<{
  open: boolean
  eventId: number
  /** The couple's email, where the page knows it. */
  email?: string
}>()
const emit = defineEmits<{ unlocked: []; close: [] }>()
const { t } = useI18n()
const store = useGuestbookAdminStore()

const digits = ref<string[]>(Array(CODE_LENGTH).fill(''))
const code = computed(() => digits.value.join(''))
const otp = ref<InstanceType<typeof OtpInput>>()
const sent = ref(false)
const sending = ref(false)
const checking = ref(false)
const error = ref<string | null>(null)

/** When another code may be asked for. */
const resendAt = ref(0)
const now = ref(Date.now())
const wait = computed(() => Math.max(0, Math.ceil((resendAt.value - now.value) / 1000)))
let clock: ReturnType<typeof setInterval> | undefined

function errorKey(err: unknown, sendingCode: boolean): string {
  if (!isAxiosError(err) || !err.response) return 'network'
  const failure: string = err.response.data?.data?.code ?? ''
  if (failure === 'too_many_requests') return sendingCode ? 'tooManySends' : 'tooManyChecks'
  return ERRORS[failure] ?? 'failed'
}

function emptyCells() {
  digits.value = Array(CODE_LENGTH).fill('')
  void nextTick(() => otp.value?.focus())
}

function codeOnItsWay(seconds: number) {
  sent.value = true
  now.value = Date.now()
  resendAt.value = now.value + seconds * 1000
  emptyCells()
}

async function send() {
  if (sending.value || wait.value) return
  sending.value = true
  error.value = null
  try {
    codeOnItsWay(await store.requestNotesCode(props.eventId))
  } catch (err) {
    error.value = errorKey(err, true)
    // a code is already in the inbox: let it be typed in
    if (error.value === 'cooldown') codeOnItsWay(COOLDOWN_SECONDS)
    else if (error.value === 'tooManySends' && !sent.value) codeOnItsWay(0)
  } finally {
    sending.value = false
  }
}

async function check() {
  if (checking.value || code.value.length < CODE_LENGTH) return
  checking.value = true
  error.value = null
  try {
    await store.unlockNotes(props.eventId, code.value)
    // closed meanwhile: it is unlocked, but nothing opens by itself
    if (props.open) emit('unlocked')
  } catch (err) {
    error.value = errorKey(err, false)
    emptyCells()
  } finally {
    checking.value = false
  }
}

watch(
  () => props.open,
  (open) => {
    clearInterval(clock)
    error.value = null
    digits.value = Array(CODE_LENGTH).fill('')
    if (!open) return
    now.value = Date.now()
    clock = setInterval(() => (now.value = Date.now()), 500)
  },
  { immediate: true },
)
// a code is used up by unlocking, here or in another of these: once locked again, ask anew
watch(
  () => store.unlockedFor(props.eventId),
  (unlocked) => {
    // at the lock, not the unlock: the dialog is still up while the notes load
    if (unlocked) return
    sent.value = false
    resendAt.value = 0
  },
)
watch(
  () => props.eventId,
  () => {
    sent.value = false
    resendAt.value = 0
  },
)
onUnmounted(() => clearInterval(clock))
</script>

<template>
  <el-dialog
    class="unlock-dialog"
    :model-value="open"
    :title="t('guestbook.unlock.title')"
    width="min(420px, 92vw)"
    append-to-body
    align-center
    @close="emit('close')"
  >
    <div class="unlock">
      <p>
        {{ email ? t('guestbook.unlock.intro', { email }) : t('guestbook.unlock.introCouple') }}
      </p>
      <p class="unlock-note">{{ t('guestbook.unlock.lasts') }}</p>

      <button
        v-if="!sent"
        type="button"
        class="bp-btn bp-btn--primary unlock-btn"
        :disabled="sending"
        @click="send"
      >
        {{ t('guestbook.unlock.send') }}
      </button>
      <form v-else class="unlock-form" @submit.prevent="check">
        <p>{{ t('guestbook.unlock.enter') }}</p>
        <div role="group" :aria-label="t('guestbook.unlock.codeLabel')">
          <OtpInput ref="otp" v-model="digits" :error="error === 'wrong'" @complete="check" />
        </div>
        <button
          type="submit"
          class="bp-btn bp-btn--primary unlock-btn"
          :disabled="checking || code.length < CODE_LENGTH"
        >
          {{ t('guestbook.unlock.submit') }}
        </button>
        <button
          type="button"
          class="bp-btn unlock-btn"
          :disabled="sending || wait > 0"
          @click="send"
        >
          {{
            wait > 0
              ? t('guestbook.unlock.resendIn', { seconds: wait })
              : t('guestbook.unlock.resend')
          }}
        </button>
      </form>
      <p v-if="error" class="unlock-error" role="alert">
        {{ t(`guestbook.unlock.errors.${error}`) }}
      </p>
    </div>
  </el-dialog>
</template>

<style scoped>
.unlock,
.unlock-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

p {
  margin: 0;
}

.unlock-note {
  color: var(--color-text-secondary);
}

.unlock-btn {
  min-height: 44px;
}

.unlock-error {
  color: var(--color-danger);
}

/* six 44px cells must fit a 320px phone */
.unlock :deep(.otp-row) {
  gap: 4px;
}

.unlock :deep(.otp-cell) {
  flex: none;
}
</style>

<!-- the dialog is outside this component's own elements -->
<style>
@media (max-width: 360px) {
  .el-dialog.unlock-dialog {
    --el-dialog-width: calc(100vw - 16px) !important;
    --el-dialog-padding-primary: 8px;
  }
}
</style>
