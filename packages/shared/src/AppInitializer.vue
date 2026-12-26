<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useTokenVerification } from './hooks/useTokenVerification'
import { useAuthenticationStore } from './stores/authentication'
import { useBareRoute } from './composables/useBareRoute'
import { useSite } from './site'

const { verifyToken, isVerifying } = useTokenVerification()
const { t } = useI18n()

// what else a site does when someone signs in or out
const site = useSite()
const { isAuthenticated } = storeToRefs(useAuthenticationStore())
watch(isAuthenticated, (signedIn) => site.onAuthChange?.(signedIn))

// guestbook guests have no account: don't make them wait for a sign-in check
const bare = useBareRoute()

onMounted(() => {
  if (!bare.value) verifyToken()
})
</script>

<template>
  <div v-if="isVerifying" class="app-initializing">
    <div class="loading-spinner"></div>
    <p>{{ t('common.justAMoment') }}</p>
  </div>

  <slot v-else />
</template>

<style scoped>
.app-initializing {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100vh;
  font-family: var(--font-mono);
  font-size: 0.8rem;
  letter-spacing: 0.08em;
  color: var(--color-text-secondary);
}

.loading-spinner {
  border: 2px solid var(--color-border);
  border-left-color: var(--color-primary);
  border-radius: 50%;
  width: 40px;
  height: 40px;
  animation: spin 1s linear infinite;
  margin-bottom: 16px;
}

@keyframes spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
