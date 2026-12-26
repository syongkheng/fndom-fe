<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { AxiosError } from 'axios'
import OtpInput from '@shared/components/common/OtpInput.vue'
import PageBackButton from '@shared/components/common/PageBackButton.vue'
import { useToast } from '@shared/composables/useToast'
import { useStepUpStore } from '@/stores/stepUp'
import { safeRedirect } from '@/utilities/redirect'

/** The server's wait between two codes. */
const COOLDOWN_SECONDS = 60
const CODE_LENGTH = 6

type Step = 'send' | 'verify'
type ErrorKey =
  | 'wrong'
  | 'expired'
  | 'tooManyTries'
  | 'tooManyChecks'
  | 'tooManySends'
  | 'cooldown'
  | 'sendFailed'
  | 'noEmail'
  | 'network'
  | 'failed'

const ERRORS: Record<string, ErrorKey> = {
  invalid_step_up_code: 'wrong',
  code_expired: 'expired',
  max_verify_attempts: 'tooManyTries',
  step_up_cooldown: 'cooldown',
  step_up_send_failed: 'sendFailed',
  step_up_no_email: 'noEmail',
}

const { t } = useI18n()
const toast = useToast()
const route = useRoute()
const router = useRouter()
const stepUp = useStepUpStore()

const digits = ref<string[]>(Array(CODE_LENGTH).fill(''))
const code = computed(() => digits.value.join(''))
const otp = ref<InstanceType<typeof OtpInput>>()
const sending = ref(false)
const verifying = ref(false)
const error = ref<ErrorKey | null>(null)

const now = ref(Date.now())
const wait = computed(() => Math.max(0, Math.ceil((stepUp.resendAt - now.value) / 1000)))
const clock = setInterval(() => (now.value = Date.now()), 500)

function errorKey(err: unknown, step: Step): ErrorKey {
  const { response } = err as AxiosError<{ data?: { code?: string } }>
  if (!response) return 'network'
  const code = response.data?.data?.code ?? ''
  if (code === 'too_many_requests') return step === 'send' ? 'tooManySends' : 'tooManyChecks'
  return ERRORS[code] ?? 'failed'
}

function emptyCells() {
  digits.value = Array(CODE_LENGTH).fill('')
  void nextTick(() => otp.value?.focus())
}

/** Only ever on a press: reloading this page must not send mail by itself. */
async function send() {
  if (sending.value || wait.value) return
  sending.value = true
  error.value = null
  try {
    await stepUp.requestCode()
    now.value = Date.now()
    emptyCells()
    if (import.meta.env.DEV) toast.info(t('auth.verify.devHint'))
  } catch (err) {
    error.value = errorKey(err, 'send')
    // a code is already in the inbox: let it be typed in
    if (error.value === 'cooldown') stepUp.awaitCode(COOLDOWN_SECONDS)
    else if (error.value === 'tooManySends') stepUp.awaitCode(0)
    // the server dropped the code it couldn't send
    else if (error.value === 'sendFailed') stepUp.clear()
    now.value = Date.now()
    if (stepUp.codeRequested) emptyCells()
  } finally {
    sending.value = false
  }
}

async function verify() {
  if (verifying.value || code.value.length < CODE_LENGTH) return
  verifying.value = true
  error.value = null
  try {
    await stepUp.verifyCode(code.value)
    if (stepUp.activeToken()) await router.replace(safeRedirect(route.query.redirect))
  } catch (err) {
    error.value = errorKey(err, 'verify')
    emptyCells()
  } finally {
    verifying.value = false
  }
}

onMounted(() => {
  if (stepUp.codeRequested) otp.value?.focus()
})
onBeforeUnmount(() => clearInterval(clock))
</script>

<template>
  <div class="unlock">
    <header class="unlock-header">
      <PageBackButton />
      <div>
        <h1>{{ t('admin.unlock.title') }}</h1>
        <p>{{ t('admin.unlock.subtitle') }}</p>
        <p class="note">{{ t('admin.unlock.subtitleNote') }}</p>
      </div>
    </header>

    <section class="bp-panel panel">
      <template v-if="!stepUp.codeRequested">
        <p>{{ t('admin.unlock.intro') }}</p>
        <el-button class="send" type="primary" :loading="sending" @click="send">
          {{ t('admin.unlock.send') }}
        </el-button>
        <p v-if="error" class="error" role="alert">{{ t(`admin.unlock.errors.${error}`) }}</p>
      </template>

      <form v-else class="code-form" @submit.prevent="verify">
        <p>{{ t('admin.unlock.enter') }}</p>
        <div role="group" :aria-label="t('admin.unlock.codeLabel')">
          <OtpInput ref="otp" v-model="digits" :error="error === 'wrong'" @complete="verify" />
        </div>
        <p v-if="error" class="error" role="alert">{{ t(`admin.unlock.errors.${error}`) }}</p>
        <el-button
          class="submit"
          type="primary"
          native-type="submit"
          :loading="verifying"
          :disabled="code.length < CODE_LENGTH"
        >
          {{ t('admin.unlock.submit') }}
        </el-button>
        <el-button class="resend" text :loading="sending" :disabled="wait > 0" @click="send">
          {{ wait > 0 ? t('admin.unlock.resendIn', { seconds: wait }) : t('admin.unlock.resend') }}
        </el-button>
      </form>
    </section>
  </div>
</template>

<style scoped>
.unlock {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  min-width: 0;
  max-width: 440px;
  padding-bottom: 48px;
}

.unlock-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding-top: 24px;
}

h1 {
  margin: 0 0 4px;
  font-size: 1.4rem;
  font-weight: 800;
  color: var(--color-heading);
}

.unlock-header p {
  font-size: 0.85rem;
}

.note {
  color: var(--color-text-secondary);
}

.panel,
.code-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.panel {
  padding: 24px 16px;
}

.send,
.submit,
.resend {
  min-height: 44px;
  margin-left: 0;
}

.error {
  color: var(--color-danger);
}

/* six cells must fit a 320px phone */
.code-form :deep(.otp-row) {
  gap: 8px;
}

.code-form :deep(.otp-cell) {
  min-width: 0;
}

/* the round one would otherwise be stretched tall */
@media (max-width: 600px) {
  .unlock-header :deep(.page-back) {
    width: 44px;
    height: 44px;
  }
}
</style>
