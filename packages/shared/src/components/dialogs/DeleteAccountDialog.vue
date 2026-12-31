<script lang="ts" setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useNav } from '@shared/hooks/useNav'
import { useToast } from '@shared/composables/useToast'
import { useSite } from '@shared/site'
import type { DeletionGuestbook } from '@shared/interfaces/AccountDeletion.model'

/**
 * Two steps: what deleting does, with the password; then the code emailed for it. A double tap on the
 * button that brought a step up must not press the one that appears under the finger.
 */
const ARM_MS = 500
const WEDDING_URL = 'https://wedding.awense.com'
const REMOVED = ['removed1', 'removed2', 'removed3', 'removed4']
const KEPT = ['kept1', 'kept2', 'kept3', 'kept4', 'kept5']
const EXPORT_STEPS = ['step1', 'step2', 'step3']

const visible = defineModel<boolean>({ required: true })

const { t } = useI18n()
const navigate = useNav()
const toast = useToast()
const authStore = useAuthenticationStore()
const site = useSite()

const step = ref<'review' | 'code'>('review')
const password = ref('')
const code = ref('')
const exported = ref(false)
const errorKey = ref('')
const busy = ref(false)
/** Seconds until another code may be asked for. */
const resendIn = ref(0)
/** undefined while it loads, null when it could not be had: nothing is sent without it. */
const guestbooks = ref<DeletionGuestbook[] | null>()
let openedAt = 0
let timer: ReturnType<typeof setInterval> | undefined
/** Which opening an answer about the guestbooks belongs to. */
let opening = 0

const withNotes = computed(() =>
  (guestbooks.value ?? []).filter((book) => book.isCouple && book.secretNoteCount > 0),
)

const manageUrl = (id: number) => `${site.brand === 'wedding' ? '' : WEDDING_URL}/guestbook/${id}`

function show(next: 'review' | 'code') {
  step.value = next
  errorKey.value = ''
  openedAt = Date.now()
}

function countDown(seconds: number) {
  clearInterval(timer)
  resendIn.value = seconds
  timer = setInterval(() => {
    if (--resendIn.value <= 0) clearInterval(timer)
  }, 1000)
}

async function check() {
  const asked = ++opening
  guestbooks.value = undefined
  const found = await authStore.checkAccountDeletion()
  if (asked === opening) guestbooks.value = found
}

// reset on opening, so nothing changes under the closing animation; secrets go on closing
watch(
  visible,
  (open) => {
    clearInterval(timer)
    password.value = code.value = ''
    if (!open) return
    exported.value = false
    resendIn.value = 0
    show('review')
    void check()
  },
  { immediate: true },
)
onBeforeUnmount(() => clearInterval(timer))

async function sendCode() {
  busy.value = true
  errorKey.value = ''
  const result = await authStore.requestDeletionCode(password.value)
  busy.value = false
  if ('resendInSeconds' in result) {
    code.value = ''
    if (step.value === 'review') show('code')
    countDown(result.resendInSeconds)
    return
  }
  // one was sent moments ago and still works: on to where it is typed
  if (result.errorKey === 'profile.delete.cooldown' && step.value === 'review') {
    show('code')
    countDown(60)
  }
  errorKey.value = result.errorKey
}

async function confirm() {
  if (!/^\d{6}$/.test(code.value.trim())) {
    errorKey.value = 'profile.delete.codeRequired'
    return
  }
  busy.value = true
  errorKey.value = ''
  const failed = await authStore.deleteAccount(password.value, code.value.trim())
  busy.value = false
  if (failed) {
    errorKey.value = failed
    return
  }
  visible.value = false
  toast.success(t('profile.delete.done'))
  navigate.redirectToTop('/')
}

function submit() {
  if (busy.value || Date.now() - openedAt < ARM_MS) return
  if (step.value === 'code') return void confirm()
  if (!guestbooks.value) return
  if (!password.value) errorKey.value = 'profile.delete.passwordRequired'
  else if (withNotes.value.length && !exported.value) errorKey.value = 'profile.delete.tickNeeded'
  else void sendCode()
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="t('profile.delete.title')"
    :show-close="!busy"
    :close-on-click-modal="false"
    :close-on-press-escape="!busy"
    class="delete-account-dialog"
    style="width: 90%; max-width: 420px"
    align-center
    append-to-body
  >
    <form novalidate @submit.prevent="submit">
      <template v-if="step === 'review'">
        <p class="delete-warning">{{ t('profile.delete.permanent') }}</p>

        <h3>{{ t('profile.delete.removedTitle') }}</h3>
        <ul>
          <li v-for="key in REMOVED" :key="key">{{ t(`profile.delete.${key}`) }}</li>
        </ul>

        <h3>{{ t('profile.delete.keptTitle') }}</h3>
        <ul>
          <li v-for="key in KEPT" :key="key">{{ t(`profile.delete.${key}`) }}</li>
        </ul>

        <p>{{ t('profile.delete.reuse') }}</p>

        <p v-if="guestbooks === undefined" role="status">{{ t('profile.delete.checking') }}</p>
        <div v-else-if="guestbooks === null" class="delete-check-failed">
          <p class="delete-failed" role="alert">{{ t('profile.delete.checkFailed') }}</p>
          <el-button size="large" @click="check">{{ t('profile.delete.retry') }}</el-button>
        </div>
        <template v-else-if="guestbooks.length">
          <h3>{{ t('profile.delete.guestbooksTitle') }}</h3>
          <ul>
            <li v-for="book in guestbooks" :key="book.id">
              <strong>{{ book.title }}</strong
              >: {{ t(`profile.delete.outcome.${book.outcome}`) }}
            </li>
          </ul>

          <div v-if="withNotes.length" class="delete-notes">
            <h3>{{ t('profile.delete.notes.title') }}</h3>
            <p>{{ t('profile.delete.notes.intro') }}</p>
            <ul>
              <li v-for="book in withNotes" :key="book.id">
                <a :href="manageUrl(book.id)" target="_blank" rel="noopener">{{
                  t('profile.delete.notes.open', { title: book.title })
                }}</a>
                ({{ t('profile.delete.notes.count', { count: book.secretNoteCount }) }})
              </li>
            </ul>
            <ol>
              <li v-for="key in EXPORT_STEPS" :key="key">
                {{ t(`profile.delete.notes.${key}`) }}
              </li>
            </ol>
            <p>{{ t('profile.delete.notes.partner') }}</p>
            <el-checkbox v-model="exported" :disabled="busy">
              {{ t('profile.delete.notes.tick') }}
            </el-checkbox>
          </div>
        </template>

        <label for="delete-account-password">{{ t('profile.delete.password') }}</label>
        <el-input
          id="delete-account-password"
          v-model="password"
          type="password"
          size="large"
          autocomplete="current-password"
          show-password
          :disabled="busy"
        />
      </template>

      <template v-else>
        <p>{{ t('profile.delete.codeSent') }}</p>
        <p class="delete-warning">{{ t('profile.delete.codeWarning') }}</p>
        <label for="delete-account-code">{{ t('profile.delete.codeLabel') }}</label>
        <el-input
          id="delete-account-code"
          v-model="code"
          size="large"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="6"
          :disabled="busy"
        />
      </template>

      <p v-if="errorKey" class="delete-failed" role="alert">{{ t(errorKey) }}</p>

      <div class="delete-actions">
        <el-button
          v-if="step === 'review'"
          type="danger"
          native-type="submit"
          size="large"
          :loading="busy"
          :disabled="!guestbooks"
        >
          {{ t('profile.delete.sendCode') }}
        </el-button>
        <template v-else>
          <el-button type="danger" native-type="submit" size="large" :loading="busy">
            {{ t('profile.delete.confirm') }}
          </el-button>
          <el-button size="large" :disabled="busy || resendIn > 0" @click="sendCode">
            {{
              resendIn > 0
                ? t('profile.delete.resendIn', { seconds: resendIn })
                : t('profile.delete.resend')
            }}
          </el-button>
        </template>
        <el-button size="large" :disabled="busy" @click="visible = false">
          {{ t('profile.delete.cancel') }}
        </el-button>
      </div>
    </form>
  </el-dialog>
</template>

<style scoped>
p {
  margin: 0 0 16px;
}

h3 {
  margin: 0 0 4px;
  font-size: 0.875rem;
  font-weight: 700;
  color: var(--color-heading);
}

ul,
ol {
  margin: 0 0 16px;
  padding-left: 24px;
}

li {
  margin-bottom: 4px;
  overflow-wrap: anywhere;
}

a {
  color: var(--color-primary);
  text-decoration: underline;
}

.delete-warning {
  font-weight: 700;
  color: var(--color-danger);
}

.delete-notes {
  margin-bottom: 16px;
  padding: 16px;
  border: 1px solid var(--color-danger);
  border-radius: 8px;
}

.delete-notes p,
.delete-notes ul,
.delete-notes ol {
  margin-bottom: 8px;
}

/* the box beside a label that wraps, and the whole row tall enough to tap */
.delete-notes .el-checkbox {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  width: 100%;
  height: auto;
  min-height: 44px;
  margin: 0;
}

.delete-notes .el-checkbox :deep(.el-checkbox__label) {
  flex: 1;
  min-width: 0;
  line-height: 1.5;
  white-space: normal;
}

/* the theme's pale border is hard to find on the one box that has to be ticked */
.delete-notes .el-checkbox :deep(.el-checkbox__inner) {
  flex-shrink: 0;
  border-color: var(--color-danger);
}

.delete-check-failed {
  margin-bottom: 16px;
}

label {
  display: block;
  margin-bottom: 8px;
}

.delete-failed {
  margin: 8px 0 0;
  color: var(--color-danger);
}

.delete-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 24px;
}

.delete-actions .el-button {
  width: 100%;
  min-height: 44px;
  margin: 0;
}

/* the app's danger colour: Element's own is too pale behind white text */
.delete-actions .el-button--danger:not(.is-disabled) {
  --el-button-bg-color: var(--color-danger);
  --el-button-border-color: var(--color-danger);
  --el-button-text-color: var(--color-on-primary);
  --el-button-hover-bg-color: var(--color-danger);
  --el-button-hover-border-color: var(--color-danger);
  --el-button-hover-text-color: var(--color-on-primary);
  --el-button-active-bg-color: var(--color-danger);
  --el-button-active-border-color: var(--color-danger);
}
</style>
