<script lang="ts" setup>
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useNav } from '@shared/hooks/useNav'
import { useToast } from '@shared/composables/useToast'

/** A double tap on the button that opens this must not press the one that appears under the finger. */
const ARM_MS = 500
const REMOVED = ['removed1', 'removed2', 'removed3', 'removed4']
const KEPT = ['kept1', 'kept2', 'kept3', 'kept4', 'kept5']

const visible = defineModel<boolean>({ required: true })

const { t } = useI18n()
const navigate = useNav()
const toast = useToast()
const authStore = useAuthenticationStore()

const password = ref('')
const errorKey = ref('')
const saving = ref(false)
let openedAt = 0

watch(
  visible,
  (open) => {
    password.value = ''
    errorKey.value = ''
    if (open) openedAt = Date.now()
  },
  { immediate: true },
)

async function submit() {
  if (saving.value || Date.now() - openedAt < ARM_MS) return
  if (!password.value) {
    errorKey.value = 'profile.delete.passwordRequired'
    return
  }
  saving.value = true
  errorKey.value = ''
  const failed = await authStore.deleteAccount(password.value)
  saving.value = false
  if (failed) {
    errorKey.value = failed
    return
  }
  visible.value = false
  toast.success(t('profile.delete.done'))
  navigate.redirectToTop('/')
}
</script>

<template>
  <el-dialog
    v-model="visible"
    :title="t('profile.delete.title')"
    :show-close="!saving"
    :close-on-click-modal="false"
    :close-on-press-escape="!saving"
    class="delete-account-dialog"
    style="width: 90%; max-width: 420px"
    align-center
    append-to-body
  >
    <form novalidate @submit.prevent="submit">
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

      <label for="delete-account-password">{{ t('profile.delete.password') }}</label>
      <el-input
        id="delete-account-password"
        v-model="password"
        type="password"
        size="large"
        autocomplete="current-password"
        show-password
        :disabled="saving"
      />
      <p v-if="errorKey" class="delete-failed" role="alert">{{ t(errorKey) }}</p>

      <div class="delete-actions">
        <el-button type="danger" native-type="submit" size="large" :loading="saving">
          {{ t('profile.delete.confirm') }}
        </el-button>
        <el-button size="large" :disabled="saving" @click="visible = false">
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

ul {
  margin: 0 0 16px;
  padding-left: 24px;
}

li {
  margin-bottom: 4px;
}

.delete-warning {
  font-weight: 700;
  color: var(--color-danger);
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
.delete-actions .el-button--danger {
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
