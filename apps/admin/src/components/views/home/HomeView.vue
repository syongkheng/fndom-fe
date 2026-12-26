<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import AppIcon from '@shared/components/common/AppIcon.vue'
import SignInPrompt from '@shared/components/common/SignInPrompt.vue'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useOwner } from '@/composables/useOwner'

// This page makes no requests of its own, so anyone may open it.
const { t } = useI18n()
const { isAuthenticated } = storeToRefs(useAuthenticationStore())
const { isOwner, checking } = useOwner()

const CARDS = [
  { key: 'logs', icon: 'settings', path: '/logs' },
  { key: 'users', icon: 'user', path: '/users' },
  { key: 'analytics', icon: 'target', path: '/analytics' },
  { key: 'domains', icon: 'link', path: '/domains' },
  { key: 'telegramAlerts', icon: 'bell', path: '/telegram-log-subscriptions' },
  { key: 'botAdmins', icon: 'bot', path: '/tg-image' },
  { key: 'analyticsSettings', icon: 'settings', path: '/analytics-access' },
]
</script>

<template>
  <div class="home">
    <header>
      <h1>{{ t('admin.name') }}</h1>
    </header>

    <section v-if="!isAuthenticated" class="bp-panel notice">
      <SignInPrompt :message="t('admin.home.signIn')" />
    </section>

    <el-skeleton v-else-if="checking" :rows="4" animated />

    <section v-else-if="!isOwner" class="bp-panel notice no-access">
      <h2>{{ t('admin.home.noAccessTitle') }}</h2>
      <p>{{ t('admin.home.noAccess') }}</p>
    </section>

    <nav v-else class="cards">
      <RouterLink v-for="card in CARDS" :key="card.key" :to="card.path" class="bp-panel card">
        <span class="card-icon"><AppIcon :name="card.icon" /></span>
        <span class="card-body">
          <span class="card-title">{{ t(`admin.home.cards.${card.key}.title`) }}</span>
          <span class="card-desc">{{ t(`admin.home.cards.${card.key}.desc`) }}</span>
        </span>
      </RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.home {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  min-width: 0;
  max-width: 860px;
  padding-bottom: 48px;
}

header {
  padding-top: 24px;
}

h1 {
  margin: 0;
  font-size: 1.6rem;
  font-weight: 800;
  color: var(--color-heading);
}

h2 {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-heading);
}

.notice {
  padding: 16px;
}

.cards {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}

.card {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 16px;
  color: inherit;
  text-decoration: none;
}

.card:hover,
.card:focus-visible {
  border-color: var(--color-primary);
}

.card-icon {
  display: flex;
  font-size: 1.6rem;
  color: var(--color-primary);
}

.card-body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.card-title {
  font-weight: 700;
  color: var(--color-heading);
}

.card-desc {
  font-size: 0.82rem;
  line-height: 1.4;
  color: var(--color-text-secondary);
}

@media (max-width: 600px) {
  .cards {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
