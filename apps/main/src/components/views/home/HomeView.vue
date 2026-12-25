<script setup lang="ts">
import AppIcon from '@shared/components/common/AppIcon.vue'
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from 'vue-i18n'

const { t, locale } = useI18n()

const today = computed(() =>
  new Date().toLocaleDateString(locale.value === 'zh' ? 'zh-CN' : 'en-GB', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
  }),
)

const greeting = computed(() => {
  const h = new Date().getHours()
  return t(
    h < 12
      ? 'dashboard.workbench.greetMorning'
      : h < 18
        ? 'dashboard.workbench.greetAfternoon'
        : 'dashboard.workbench.greetEvening',
  )
})

// One tip per day, rotating — a small reason to come back and poke around.
const TIP_COUNT = 2
const tip = computed(() => {
  const day = Math.floor(Date.now() / 86_400_000)
  return t(`dashboard.workbench.tip${(day % TIP_COUNT) + 1}`)
})

// One card for each site. House is still a page here until it becomes a site of its own.
const SITES: { key: string; icon: string; tint: string; to?: string; href?: string }[] = [
  { key: 'wedding', icon: 'book', tint: 'var(--color-accent)', href: 'https://wedding.awense.com' },
  { key: 'budget', icon: 'card', tint: '#7A5AF8', href: 'https://budget.awense.com' },
  { key: 'house', icon: 'home', tint: '#E8452C', to: '/house' },
]
</script>

<template>
  <div class="page-container">
    <section class="hero">
      <div class="hero-text">
        <span class="hero-date">{{ today }}</span>
        <h1 class="hero-title">{{ greeting }}</h1>
        <p class="hero-sub">{{ t('dashboard.workbench.sub') }}</p>
        <p class="hero-tip">
          <span class="hero-tip-tag">{{ t('dashboard.workbench.tipLabel') }}</span> {{ tip }}
        </p>
      </div>
      <div class="hero-art" aria-hidden="true"><AppIcon name="lantern" size="1em" /></div>
    </section>

    <div class="tiles">
      <component
        :is="site.to ? RouterLink : 'a'"
        v-for="site in SITES"
        :key="site.key"
        v-bind="site.to ? { to: site.to } : { href: site.href }"
        class="tile"
        :style="{ '--tint': site.tint }"
      >
        <span class="tile-icon" aria-hidden="true"
          ><AppIcon :name="site.icon" size="1.5rem"
        /></span>
        <span class="tile-title">{{ t(`dashboard.workbench.sites.${site.key}.title`) }}</span>
        <span class="tile-desc">{{ t(`dashboard.workbench.sites.${site.key}.desc`) }}</span>
      </component>
    </div>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-top: 20px;
  padding: 28px 30px;
  border-radius: 28px;
  color: #fff;
  background: linear-gradient(125deg, #e8452c 0%, #f06a35 55%, #f2a81d 120%);
  box-shadow: 0 14px 34px rgba(232, 69, 44, 0.28);
  overflow: hidden;
}

/* soft bokeh circles */
.hero::before,
.hero::after {
  content: '';
  position: absolute;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
  pointer-events: none;
}
.hero::before {
  width: 220px;
  height: 220px;
  right: -50px;
  top: -90px;
}
.hero::after {
  width: 120px;
  height: 120px;
  right: 130px;
  bottom: -60px;
}

.hero-text {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.hero-date {
  align-self: flex-start;
  padding: 2px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.22);
  font-size: 0.78rem;
  font-weight: 700;
}

.hero-title {
  margin: 0;
  color: #fff;
  font-size: 1.9rem;
  font-weight: 800;
  line-height: 1.2;
}

.hero-sub {
  margin: 0;
  font-size: 0.98rem;
  opacity: 0.92;
}

.hero-tip {
  margin: 10px 0 0;
  padding: 8px 12px;
  border-radius: 14px;
  background: rgba(0, 0, 0, 0.16);
  font-size: 0.85rem;
  line-height: 1.45;
}

.hero-tip-tag {
  display: inline-block;
  margin-right: 6px;
  padding: 0 8px;
  border-radius: 999px;
  background: #ffd36b;
  color: #5a2a00;
  font-size: 0.72rem;
  font-weight: 800;
}

.hero-art {
  position: relative;
  z-index: 1;
  flex-shrink: 0;
  font-size: 4.6rem;
  line-height: 1;
  filter: drop-shadow(0 8px 12px rgba(0, 0, 0, 0.25));
  transform-origin: 50% 0;
  animation: sway 3.6s ease-in-out infinite;
}

@keyframes sway {
  0%,
  100% {
    transform: rotate(-6deg);
  }
  50% {
    transform: rotate(6deg);
  }
}

.tiles {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin-top: 16px;
}

.tile {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 16px;
  text-decoration: none;
  color: var(--color-text);
  background: var(--color-background-soft);
  border: 1px solid var(--color-divider);
  border-radius: 22px;
  box-shadow: var(--shadow-card);
  transition:
    transform 0.18s ease,
    box-shadow 0.18s ease;
}

.tile:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow-pop);
}

.tile:active {
  transform: scale(0.97);
}

.tile:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 2px;
}

.tile-icon {
  display: grid;
  place-items: center;
  width: 46px;
  height: 46px;
  margin-bottom: 8px;
  border-radius: 16px;
  font-size: 1.5rem;
  color: var(--tint, var(--color-primary));
  background: color-mix(in srgb, var(--tint, var(--color-primary)) 16%, transparent);
  transition: transform 0.25s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.tile:hover .tile-icon {
  transform: rotate(-8deg) scale(1.12);
}

.tile-title {
  font-size: 0.98rem;
  font-weight: 800;
  color: var(--color-heading);
}

.tile-desc {
  font-size: 0.78rem;
  line-height: 1.35;
  color: var(--color-text-secondary);
}

@media (max-width: 560px) {
  .hero {
    padding: 22px 20px;
    border-radius: 24px;
  }
  .hero-title {
    font-size: 1.5rem;
  }
  .hero-art {
    font-size: 3.2rem;
  }
  .tiles {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-art {
    animation: none;
  }
}
</style>
