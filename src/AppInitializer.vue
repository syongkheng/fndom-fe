<script setup lang="ts">
import { onMounted, watch } from 'vue'
import { storeToRefs } from 'pinia'
import { useTokenVerification } from './hooks/useTokenVerification'
import { useAuthenticationStore } from './stores/authentication'
import { useAnalyticsStore } from './stores/analytics'
import { useBareRoute } from './composables/useBareRoute'

const { verifyToken, isVerifying } = useTokenVerification()

// Load the analytics dashboards this user can see (drives the "Analytics" nav link);
// clear them on logout so the next account doesn't inherit the list.
const analyticsStore = useAnalyticsStore()
const { isAuthenticated } = storeToRefs(useAuthenticationStore())
watch(
  isAuthenticated,
  (authed) => (authed ? analyticsStore.loadSystems(true) : analyticsStore.reset()),
  { immediate: false },
)

// guestbook guests have no account: don't make them wait for a sign-in check
const bare = useBareRoute()

onMounted(() => {
  if (!bare.value) verifyToken()
})
</script>

<template>
  <div v-if="isVerifying" class="app-initializing">
    <div class="loading-spinner"></div>
    <p>Verifying session...</p>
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
