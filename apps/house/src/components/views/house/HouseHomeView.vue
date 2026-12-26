<script setup lang="ts">
import { computed, ref, shallowRef, watch, watchEffect, type Component } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { hasUsedPlanner, markWelcomed } from '@/utilities/welcome'
import HouseLanding from './HouseLanding.vue'

/**
 * `/` is the planner, except on a first visit, where it says what the planner is. `/about` always says
 * it. Both routes use this component, so it lives through a move from one to the other.
 */
const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { isAuthenticated } = storeToRefs(useAuthenticationStore())

const usedBefore = hasUsedPlanner()
// never set back: signing out, or closing the sign-in that asked for ?showLogin, keeps the planner open
const entered = ref(false)
watchEffect(() => {
  if (route.name !== 'house') return
  if (usedBefore || isAuthenticated.value || route.query.showLogin === 'true') entered.value = true
})
const showPlanner = computed(() => route.name === 'house' && entered.value)

// loaded only when it is to be shown: the landing does not need the 3D engine
const planner = shallowRef<Component>()
const failed = ref(false)
async function loadPlanner() {
  try {
    planner.value = (await import('./HousePlannerView.vue')).default
  } catch (error) {
    console.error(error)
    failed.value = true
  }
}
watch(
  showPlanner,
  (show) => {
    if (show && !planner.value) void loadPlanner()
  },
  { immediate: true },
)

function start() {
  markWelcomed()
  entered.value = true
  if (route.name !== 'house') void router.push('/')
}

// a chunk that failed to load stays failed until the page is loaded again
const reload = () => window.location.reload()
</script>

<template>
  <HouseLanding v-if="!showPlanner" @start="start" />
  <component :is="planner" v-else-if="planner" />
  <div v-else class="opening">
    <template v-if="failed">
      <p role="alert">{{ t('house.landing.loadFailed') }}</p>
      <button type="button" class="bp-btn reload" @click="reload">
        {{ t('house.landing.reload') }}
      </button>
    </template>
    <p v-else role="status">{{ t('common.loading') }}</p>
  </div>
</template>

<style scoped>
.opening {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 12px;
  width: 100%;
  height: calc(100dvh - 64px);
  padding: 16px;
  text-align: center;
}

.reload {
  min-height: 44px;
}
</style>
