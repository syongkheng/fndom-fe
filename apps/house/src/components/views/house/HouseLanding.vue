<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import LandingPage from '@shared/components/landing/LandingPage.vue'
import { useAuthenticationStore } from '@shared/stores/authentication'
import FloorPlanArt from './FloorPlanArt.vue'

/** What the planner is: for a first visit, and always at /about. It fills the screen and scrolls itself. */
const emit = defineEmits<{ start: [] }>()
const { t } = useI18n()
const { isAuthenticated } = storeToRefs(useAuthenticationStore())

const features = computed(() =>
  (
    [
      ['size', 'home'],
      ['view', 'cube'],
      ['warn', 'warning'],
      ['keep', 'download'],
    ] as const
  ).map(([key, icon]) => ({
    icon,
    title: t(`house.landing.features.${key}.title`),
    text: t(`house.landing.features.${key}.text`),
  })),
)

const steps = computed(() =>
  ['open', 'add', 'look'].map((key) => ({
    title: t(`house.landing.steps.${key}.title`),
    text: t(`house.landing.steps.${key}.text`),
  })),
)
</script>

<template>
  <div class="house-landing">
    <LandingPage
      :title="t('house.landing.title')"
      :lead="t('house.landing.lead')"
      :note="t('house.landing.note')"
      :features="features"
      :steps="steps"
      :facts="[t('house.landing.facts.plan'), t('house.landing.facts.saved')]"
      :sign-in="isAuthenticated ? undefined : t('house.landing.signIn')"
    >
      <template #actions>
        <button type="button" class="bp-btn bp-btn--primary start" @click="emit('start')">
          {{ t('house.landing.start') }}
        </button>
      </template>
      <template #art>
        <FloorPlanArt :label="t('house.landing.artLabel')" />
      </template>
      <!-- this route has no footer -->
      <router-link class="hyperlink privacy" to="/privacy">
        {{ t('footer.links.privacy') }}
      </router-link>
    </LandingPage>
  </div>
</template>

<style scoped>
.house-landing {
  width: 100%;
  /* the viewport under the 64px header; the planner's route leaves the scrolling to its page */
  height: calc(100dvh - 64px);
  padding: 0 8px;
  overflow-y: auto;
}

.privacy {
  display: inline-flex;
  align-items: center;
  align-self: center;
  min-height: 44px;
}
</style>
