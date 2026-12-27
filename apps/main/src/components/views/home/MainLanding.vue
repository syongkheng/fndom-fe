<script setup lang="ts">
import AppIcon from '@shared/components/common/AppIcon.vue'
import LandingPage from '@shared/components/landing/LandingPage.vue'
import { useI18n } from 'vue-i18n'
import { SITES } from './sites'

/** awense.com for someone who is not signed in: what the three sites are, and what each one needs. */
const { t } = useI18n()
</script>

<template>
  <LandingPage
    :title="t('landing.title')"
    :lead="t('landing.lead')"
    :note="t('landing.note')"
    :facts="[t('landing.facts.data')]"
    :sign-in="t('landing.signIn')"
  >
    <template #art>
      <div class="art" aria-hidden="true">
        <span
          v-for="site in SITES"
          :key="site.key"
          class="art-icon"
          :style="{ '--tint': site.tint }"
        >
          <AppIcon :name="site.icon" size="44" />
        </span>
      </div>
    </template>
    <template #cards>
      <div class="tiles">
        <a
          v-for="site in SITES"
          :key="site.key"
          :href="site.href"
          class="tile bp-panel"
          :style="{ '--tint': site.tint }"
        >
          <span class="tile-icon" aria-hidden="true">
            <AppIcon :name="site.icon" size="1.5rem" />
          </span>
          <h2 class="tile-title">{{ t(`dashboard.workbench.sites.${site.key}.title`) }}</h2>
          <p class="tile-desc">{{ t(`landing.sites.${site.key}.desc`) }}</p>
          <p class="tile-need">{{ t(`landing.sites.${site.key}.need`) }}</p>
          <span class="tile-go">
            {{ t('landing.open') }}
            <AppIcon name="chevron" size="16" />
          </span>
        </a>
      </div>
    </template>
  </LandingPage>
</template>

<style scoped>
/* the cards are the picture on a phone: the icons would only push them down */
@media (max-width: 800px) {
  :deep(.landing-art) {
    display: none;
  }
}

.art {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-height: 200px;
}

.art-icon {
  display: grid;
  place-items: center;
  width: 96px;
  height: 96px;
  border-radius: 28px;
  color: var(--tint);
  background: var(--color-background-soft);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.2);
}

.art-icon:nth-child(2) {
  transform: translateY(-24px);
}

.tiles {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.tile {
  display: grid;
  grid-template-areas: 'icon title' 'desc desc' 'need need' 'go go';
  grid-template-columns: auto minmax(0, 1fr);
  align-items: center;
  gap: 8px 12px;
  padding: 16px;
  color: var(--color-text);
  text-decoration: none;
}

.tile:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-pop);
}

.tile:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.tile-icon {
  display: grid;
  grid-area: icon;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 14px;
  color: var(--tint);
  background: color-mix(in srgb, var(--tint) 16%, transparent);
}

.tile-title {
  grid-area: title;
  font-size: 1.25rem;
  font-weight: 800;
  color: var(--color-heading);
}

.tile-desc {
  grid-area: desc;
  align-self: start;
  line-height: 1.5;
}

.tile-need {
  grid-area: need;
  align-self: start;
  padding-top: 8px;
  border-top: 1px solid var(--color-divider);
  font-size: 0.95rem;
  line-height: 1.5;
  color: var(--color-text-secondary);
}

.tile-go {
  display: inline-flex;
  grid-area: go;
  align-items: center;
  gap: 4px;
  font-weight: 800;
  color: var(--color-primary);
}

/* side by side, the cards' lines stay level with each other */
@media (min-width: 720px) {
  .tiles {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .tile {
    grid-template-areas: 'icon' 'title' 'desc' 'need' 'go';
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: subgrid;
    grid-row: span 5;
    justify-items: start;
    row-gap: 8px;
  }

  .tile-need {
    justify-self: stretch;
  }
}
</style>
