<script setup lang="ts">
import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import AppIcon from '@shared/components/common/AppIcon.vue'
import LandingPage from '@shared/components/landing/LandingPage.vue'
import { useNav } from '@shared/hooks/useNav'
import { useAuthenticationStore } from '@shared/stores/authentication'
import FloorPlanArt from './FloorPlanArt.vue'

/** What the planner is: for a first visit, and always at /about. */
const emit = defineEmits<{ start: [] }>()
const { t } = useI18n()
const { redirectToTop } = useNav()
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
      <template #cards>
        <a
          class="bp-panel estate-card"
          href="/rail-green"
          @click.exact.prevent="redirectToTop('/rail-green')"
        >
          <AppIcon name="building" size="32" />
          <div>
            <h2>{{ t('house.railGreen.card.title') }}</h2>
            <p>{{ t('house.railGreen.card.text') }}</p>
          </div>
          <AppIcon name="chevron" size="20" />
        </a>
      </template>
      <!-- this route has no footer -->
      <a class="hyperlink privacy" href="/privacy" @click.exact.prevent="redirectToTop('/privacy')">
        {{ t('footer.links.privacy') }}
      </a>
    </LandingPage>
  </div>
</template>

<style scoped>
.estate-card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  color: var(--color-text);
  text-decoration: none;
}
.estate-card:hover {
  border-color: var(--color-primary);
}
.estate-card:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}
.estate-card > :first-child {
  color: var(--color-primary);
}
.estate-card div {
  flex: 1;
  min-width: 0;
}
.estate-card h2 {
  font-size: 1.1rem;
  font-weight: 800;
  color: var(--color-heading);
}
.estate-card p {
  color: var(--color-text-secondary);
  line-height: 1.5;
}
@media (max-width: 359px) {
  .estate-card > :first-child {
    display: none; /* the words need the width */
  }
}

/* no height and no scrolling of its own: the page scrolls, so the keys work before anything is clicked */
.house-landing {
  width: 100%;
  padding: 0 8px;
}

.privacy {
  display: inline-flex;
  align-items: center;
  align-self: center;
  min-height: 44px;
}
</style>
