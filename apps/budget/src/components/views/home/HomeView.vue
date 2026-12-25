<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import SignInPrompt from '@shared/components/common/SignInPrompt.vue'
import { useAuthenticationStore } from '@shared/stores/authentication'
import SetupGuide from '@/components/applepay/SetupGuide.vue'
import ApplePayDashboardView from '../applepay/ApplePayDashboardView.vue'

const { t } = useI18n()
// this is the site's home page, so signed-out visitors see it too
const { isAuthenticated } = storeToRefs(useAuthenticationStore())
</script>

<template>
  <ApplePayDashboardView v-if="isAuthenticated" />
  <div v-else class="budget-intro">
    <header class="head">
      <h1>{{ t('budget.name') }}</h1>
    </header>
    <div class="intro">
      <p>{{ t('budget.intro') }}</p>
      <p class="intro-more">{{ t('budget.introMore') }}</p>
    </div>

    <section class="bp-panel signin">
      <SignInPrompt :message="t('budget.signIn')" />
    </section>

    <section class="bp-panel guide">
      <h2>{{ t('applepay.setup.title') }}</h2>
      <SetupGuide signed-out>
        <template #key>
          <span class="guide-key">{{ t('budget.guideSignIn') }}</span>
        </template>
      </SetupGuide>
    </section>
  </div>
</template>

<style scoped>
.budget-intro {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  min-width: 0;
  max-width: 860px;
  padding-bottom: 48px;
}

.head {
  padding-top: 24px;
}

h1 {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 800;
  color: var(--color-heading);
}

h2 {
  margin: 0 0 12px;
  font-size: 1.1rem;
  color: var(--color-heading);
}

.intro p {
  margin: 0;
}

.intro-more {
  color: var(--color-text-secondary);
}

.signin,
.guide {
  padding: 16px;
}

/* the page's main action here: full contrast, and tall enough for a finger */
.signin :deep(.signin-msg) {
  opacity: 1;
}

.signin :deep(.el-button) {
  min-height: 44px;
  padding: 0 24px;
}

.guide-key {
  font-size: 0.82rem;
  font-weight: 600;
}
</style>
