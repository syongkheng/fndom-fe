<script lang="ts" setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { storeToRefs } from 'pinia'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useLayoutStateStore } from '@shared/stores/layoutState'
import { useNav } from '@shared/hooks/useNav'
import ConsentCheckbox from './ConsentCheckbox.vue'

/**
 * Accounts made before consent was recorded are asked once. Nothing else can be used until they agree or
 * sign out. Only shown when the server says consent is missing (`false`, never merely absent).
 */
const { t } = useI18n()
const route = useRoute()
const navigate = useNav()
const authStore = useAuthenticationStore()
const layoutStore = useLayoutStateStore()
const { isAuthenticated, consented } = storeToRefs(authStore)

// Not over the policy itself: it must be readable first, and it holds the contact form. A route with no
// name yet is one the router is still loading, which may turn out to be the policy. It waits for the
// sign-in dialog to close, which would otherwise take the keyboard focus back from it.
const visible = computed(
  () =>
    isAuthenticated.value &&
    consented.value === false &&
    !layoutStore.loginDialog.isVisible &&
    !!route.name &&
    route.name !== 'privacy',
)

const agreed = ref(false)
const unticked = ref(false)
const saving = ref(false)
const errorKey = ref('')
watch(agreed, () => (unticked.value = false))
watch(visible, () => {
  agreed.value = unticked.value = false
  errorKey.value = ''
})

async function submit() {
  if (saving.value) return
  unticked.value = !agreed.value
  if (unticked.value) return
  saving.value = true
  errorKey.value = ''
  errorKey.value = (await authStore.recordConsent()) ?? ''
  saving.value = false
}

function signOut() {
  authStore.handleLogout()
  navigate.redirectToLanding()
}
</script>

<template>
  <el-dialog
    :model-value="visible"
    :title="t('consent.dialogTitle')"
    :show-close="false"
    :close-on-click-modal="false"
    :close-on-press-escape="false"
    class="consent-dialog"
    style="width: 90%; max-width: 420px"
    align-center
    append-to-body
  >
    <form novalidate @submit.prevent="submit">
      <p class="consent-intro">{{ t('consent.dialogBody') }}</p>
      <ConsentCheckbox v-model="agreed" :error="unticked" />
      <p v-if="errorKey" class="consent-failed" role="alert">{{ t(errorKey) }}</p>
      <div class="consent-actions">
        <el-button type="primary" native-type="submit" size="large" :loading="saving">
          {{ t('consent.continue') }}
        </el-button>
        <el-button size="large" @click="signOut">{{ t('consent.signOut') }}</el-button>
      </div>
    </form>
  </el-dialog>
</template>

<style scoped>
.consent-intro {
  margin: 0 0 16px;
}

.consent-failed {
  margin: 8px 0 0;
  color: var(--color-danger);
}

.consent-actions {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-top: 24px;
}

.consent-actions .el-button {
  width: 100%;
  min-height: 44px;
  margin: 0;
}
</style>
