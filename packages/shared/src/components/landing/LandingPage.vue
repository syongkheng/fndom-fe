<script setup lang="ts">
import { watch } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@shared/components/common/AppIcon.vue'
import SignInPrompt from '@shared/components/common/SignInPrompt.vue'
import { useAuthenticationStore } from '@shared/stores/authentication'

/**
 * What a signed-out visitor sees first: what the site is, what they can do, how to start and what to
 * know, then one way to sign in. The page decides the words; `actions` are its main buttons (give
 * them the `bp-btn` class), `art` its picture, `cards` comes straight after the top and the default
 * slot at the very end.
 */
defineProps<{
  title: string
  lead: string
  note?: string
  features?: { icon: string; title: string; text: string }[]
  steps?: { title: string; text: string }[]
  facts: string[]
  /** What the sign-in block says; without it there is no block. */
  signIn?: string
}>()

const { t } = useI18n()

// Signing in from the bottom of this page swaps it for the tool, which should open at its top.
// 'sync': by the time an ordinary watcher ran, this page would be gone.
const authentication = useAuthenticationStore()
watch(
  () => authentication.isAuthenticated,
  (signedIn) => {
    if (signedIn) window.scrollTo(0, 0)
  },
  { flush: 'sync' },
)
</script>

<template>
  <div class="landing">
    <header class="landing-hero" :class="{ 'landing-hero--art': !!$slots.art }">
      <div class="landing-intro">
        <h1>{{ title }}</h1>
        <p class="landing-lead">{{ lead }}</p>
        <p v-if="note" class="landing-note">{{ note }}</p>
        <div v-if="$slots.actions" class="landing-actions">
          <slot name="actions" />
        </div>
      </div>
      <div v-if="$slots.art" class="landing-art">
        <slot name="art" />
      </div>
    </header>

    <slot name="cards" />

    <section v-if="features?.length" class="landing-section">
      <h2>{{ t('landing.heading.features') }}</h2>
      <ul class="landing-features">
        <li v-for="feature in features" :key="feature.title" class="bp-panel landing-feature">
          <span class="landing-icon" aria-hidden="true">
            <AppIcon :name="feature.icon" size="22" />
          </span>
          <h3>{{ feature.title }}</h3>
          <p>{{ feature.text }}</p>
        </li>
      </ul>
    </section>

    <section v-if="steps?.length" class="landing-section">
      <h2>{{ t('landing.heading.steps') }}</h2>
      <ol class="landing-steps">
        <li v-for="(step, i) in steps" :key="step.title">
          <span class="landing-num" aria-hidden="true">{{ i + 1 }}</span>
          <div>
            <h3>{{ step.title }}</h3>
            <p>{{ step.text }}</p>
          </div>
        </li>
      </ol>
    </section>

    <section class="landing-section">
      <h2>{{ t('landing.heading.facts') }}</h2>
      <ul class="landing-facts">
        <li v-for="fact in facts" :key="fact">
          <AppIcon name="check" size="18" />
          <span>{{ fact }}</span>
        </li>
      </ul>
    </section>

    <section v-if="signIn" class="bp-panel signin">
      <SignInPrompt :message="signIn" />
    </section>

    <slot />
  </div>
</template>

<style scoped>
.landing {
  display: flex;
  flex-direction: column;
  gap: 32px;
  width: 100%;
  min-width: 0;
  max-width: 960px;
  margin: 0 auto;
  padding: 16px 8px 48px;
  overflow-wrap: break-word;
}

/*
 * The app's own red is only 3.9:1 with white, and 3.7:1 as text on the page. Links are set again
 * because their colour was already worked out from it higher up; hovering them must stay readable too.
 */
html:not(.dark) .landing {
  --color-primary: #d2361f;
  --el-color-primary: var(--color-primary);
  --hyperlink-color: var(--color-primary);
  --hyperlink-hover: #a82a17;
}

.landing-hero {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  align-items: center;
  gap: 24px;
}

.landing-intro {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 12px;
}

h1 {
  font-size: 1.8rem;
  font-weight: 800;
  line-height: 1.2;
  color: var(--color-heading);
  text-wrap: balance;
}

.landing-lead {
  font-size: 1.15rem;
  line-height: 1.5;
}

.landing-note {
  color: var(--color-text-secondary);
}

.landing-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  width: 100%;
  margin-top: 4px;
}

.landing-actions :deep(.bp-btn) {
  display: inline-flex;
  flex: 1 1 100%;
  align-items: center;
  justify-content: center;
  min-height: 48px;
  padding: 8px 24px;
  font-size: 1.05rem;
  text-align: center;
  text-decoration: none;
}

/* the warm panel every picture stands on; no words go straight onto it */
.landing-art {
  display: flex;
  justify-content: center;
  padding: 16px;
  border-radius: 28px;
  background: linear-gradient(125deg, #e8452c 0%, #f06a35 55%, #f2a81d 120%);
  box-shadow: 0 14px 34px rgba(232, 69, 44, 0.28);
  overflow: hidden;
}

.landing-art > :deep(*) {
  width: 100%;
  max-width: 440px;
}

h2 {
  margin-bottom: 12px;
  font-size: 1.3rem;
  font-weight: 800;
  color: var(--color-heading);
}

h3 {
  font-size: 1.05rem;
  font-weight: 800;
  line-height: 1.35;
  color: var(--color-heading);
}

ul,
ol {
  padding: 0;
  list-style: none;
}

.landing-features {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.landing-feature {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  align-content: start;
  column-gap: 12px;
  row-gap: 4px;
  padding: 16px;
}

.landing-icon {
  display: grid;
  grid-row: span 2;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  color: var(--color-primary);
  background: var(--color-primary-soft);
}

.landing-feature p,
.landing-steps p {
  color: var(--color-text-secondary);
  line-height: 1.5;
}

.landing-steps {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

.landing-steps li {
  display: flex;
  align-items: flex-start;
  gap: 12px;
}

.landing-steps li > div {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.landing-num {
  display: grid;
  flex-shrink: 0;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  font-weight: 800;
  color: var(--color-on-primary);
  background: var(--color-primary);
}

.landing-facts {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.landing-facts li {
  display: flex;
  align-items: flex-start;
  gap: 8px;
}

.landing-facts :deep(svg) {
  margin-top: 0.2em;
  color: var(--color-success);
}

.signin {
  padding: 16px;
}

/* the page's main way in: full contrast, and tall enough for a finger */
.signin :deep(.signin-msg) {
  font-size: 1rem;
  opacity: 1;
}

.signin :deep(.el-button) {
  min-height: 48px;
  padding: 0 32px;
  font-size: 1.05rem;
}

@media (min-width: 481px) {
  .landing-actions :deep(.bp-btn) {
    flex: 0 0 auto;
  }
}

@media (min-width: 640px) {
  .landing-features {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (min-width: 801px) {
  .landing {
    gap: 48px;
    padding-top: 32px;
  }

  .landing-hero--art {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 32px;
  }

  h1 {
    font-size: 2.4rem;
  }

  .landing-steps {
    grid-auto-columns: minmax(0, 1fr);
    grid-auto-flow: column;
    grid-template-columns: none;
  }
}
</style>
