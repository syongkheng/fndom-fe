<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@shared/components/common/AppIcon.vue'
import Collapsible from '@shared/components/common/Collapsible.vue'
import LandingPage from '@shared/components/landing/LandingPage.vue'
import SetupGuide from '@/components/applepay/SetupGuide.vue'

/** The budget site for someone who is not signed in: what it does, what it needs and how to set it up. */
const { t } = useI18n()
const guide = ref<InstanceType<typeof Collapsible>>()

const features = computed(() =>
  (
    [
      ['listed', 'chat'],
      ['charts', 'chart'],
      ['cash', 'wallet'],
      ['export', 'download'],
    ] as const
  ).map(([key, icon]) => ({
    icon,
    title: t(`budget.landing.features.${key}.title`),
    text: t(`budget.landing.features.${key}.text`),
  })),
)

const steps = computed(() =>
  ['key', 'shortcut', 'alerts'].map((key) => ({
    title: t(`budget.landing.steps.${key}.title`),
    text: t(`budget.landing.steps.${key}.text`),
  })),
)

// the picture: a bank's text turns into a line in the list
const ROWS = [
  { key: 'kopi', tint: '#e8452c' },
  { key: 'market', tint: '#7a5af8' },
  { key: 'bakery', tint: '#2fb5a8' },
]
</script>

<template>
  <LandingPage
    :title="t('budget.intro')"
    :lead="t('budget.introMore')"
    :features="features"
    :steps="steps"
    :facts="[
      t('budget.landing.facts.phone'),
      t('budget.landing.facts.banks'),
      t('budget.landing.facts.saved'),
    ]"
    :sign-in="t('budget.signIn')"
  >
    <template #actions>
      <button type="button" class="bp-btn bp-btn--primary setup" @click="guide?.reveal()">
        {{ t('budget.landing.setup') }}
      </button>
    </template>
    <template #art>
      <div class="art" aria-hidden="true">
        <p class="art-text">{{ t('budget.landing.art.text') }}</p>
        <AppIcon class="art-arrow" name="chevron" size="28" />
        <div class="art-list">
          <ul>
            <li v-for="row in ROWS" :key="row.key" :style="{ '--tint': row.tint }">
              {{ t(`budget.landing.art.${row.key}`) }}
            </li>
          </ul>
          <span class="art-pie" />
        </div>
      </div>
    </template>
    <Collapsible ref="guide" class="bp-panel guide" :title="t('applepay.setup.title')">
      <SetupGuide signed-out>
        <template #key>
          <span class="guide-key">{{ t('budget.guideSignIn') }}</span>
        </template>
      </SetupGuide>
    </Collapsible>
  </LandingPage>
</template>

<style scoped>
.art {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.art-text,
.art-list {
  background: var(--color-background-soft);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.2);
}

/* a message as the phone shows it */
.art-text {
  align-self: flex-start;
  max-width: 85%;
  padding: 8px 16px;
  border-radius: 16px 16px 16px 4px;
  color: var(--color-text);
  font-weight: 600;
  line-height: 1.4;
}

/* white on the gradient: a picture, not text */
.art-arrow {
  color: #fff;
  transform: rotate(90deg);
}

.art-list {
  display: flex;
  align-items: center;
  gap: 16px;
  width: 100%;
  padding: 8px 16px;
  border-radius: 16px;
}

.art-list ul {
  flex: 1;
  min-width: 0;
  padding: 0;
  list-style: none;
}

.art-list li {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 40px;
  color: var(--color-heading);
  font-weight: 700;
}

.art-list li::before {
  content: '';
  flex-shrink: 0;
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--tint);
}

.art-pie {
  flex-shrink: 0;
  width: 72px;
  height: 72px;
  border-radius: 50%;
  background: conic-gradient(#e8452c 0 45%, #7a5af8 45% 75%, #2fb5a8 75% 100%);
}

.guide {
  padding: 0 16px;
}

.guide-key {
  font-size: 0.82rem;
  font-weight: 600;
}

/* the guide's own controls are small; on this page they are tall enough for a finger */
.guide :deep(.bank-guide-selector .el-radio-button__inner) {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding-inline: 16px;
}

.guide :deep(.bank-guide-shortcut-link) {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
}
</style>
