<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PageBackButton from '@shared/components/common/PageBackButton.vue'
import { useToast } from '@shared/composables/useToast'
import { useNav } from '@shared/hooks/useNav'
import { useAnalyticsStore } from '@/stores/analytics'
import type { AnalyticsSystemAdmin } from '@/interfaces/analytics.model'

const { t } = useI18n()
const toast = useToast()
const nav = useNav()
const store = useAnalyticsStore()

const loading = ref(true)
const systems = ref<AnalyticsSystemAdmin[]>([])
const originsInput = reactive<Record<string, string>>({})
const busy = ref<string | null>(null)

function syncOrigins(list: AnalyticsSystemAdmin[]) {
  for (const s of list) originsInput[s.key] = s.allowedOrigins.join('\n')
}

async function load() {
  loading.value = true
  try {
    systems.value = await store.adminListSystems()
    syncOrigins(systems.value)
  } catch {
    toast.error(t('admin.analyticsAccess.loadFailed'))
  } finally {
    loading.value = false
  }
}

async function saveOrigins(system: AnalyticsSystemAdmin) {
  const allowedOrigins = (originsInput[system.key] ?? '')
    .split('\n')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean)
  busy.value = `origins:${system.key}`
  try {
    systems.value = await store.adminSaveSystem({ ...system, allowedOrigins })
    syncOrigins(systems.value)
    toast.success(t('admin.analyticsAccess.originsSaved'))
  } catch {
    toast.error(t('admin.analyticsAccess.originsSaveFailed'))
  } finally {
    busy.value = null
  }
}

onMounted(load)
</script>

<template>
  <div class="page-container aa-page">
    <div class="aa-header">
      <PageBackButton />
      <div>
        <h1 class="aa-title">{{ t('admin.analyticsAccess.title') }}</h1>
        <p class="aa-subtitle">{{ t('admin.analyticsAccess.subtitle') }}</p>
      </div>
    </div>

    <el-skeleton v-if="loading" :rows="8" animated />

    <div v-else class="aa-list">
      <section v-for="s in systems" :key="s.key" class="aa-card">
        <header class="aa-card-head">
          <div class="aa-card-name">
            <span class="aa-card-title">{{ s.displayName }}</span>
            <span class="aa-card-key">{{ s.key }}</span>
            <el-tag v-if="!s.active" size="small" type="info">{{
              t('admin.analyticsAccess.inactive')
            }}</el-tag>
          </div>
          <el-button
            v-if="s.active"
            size="small"
            text
            type="primary"
            @click="nav.redirectTo(`/analytics/${s.key}`)"
          >
            {{ t('admin.analyticsAccess.viewDashboard') }} →
          </el-button>
        </header>

        <div class="aa-breakpoints">
          <span class="aa-label">{{ t('admin.analyticsAccess.breakpoints') }}</span>
          <span v-for="b in s.breakpoints" :key="b.key" class="aa-chip">
            {{ b.label }} · {{ t(`analytics.sizes.${b.size}`) }}
          </span>
        </div>

        <div class="aa-section">
          <span class="aa-label">{{ t('admin.analyticsAccess.origins') }}</span>
          <p class="aa-muted">{{ t('admin.analyticsAccess.originsHint') }}</p>
          <el-input v-model="originsInput[s.key]" type="textarea" :rows="2" size="small" />
          <el-button
            class="aa-save"
            size="small"
            :loading="busy === `origins:${s.key}`"
            @click="saveOrigins(s)"
          >
            {{ t('admin.analyticsAccess.originsSave') }}
          </el-button>
        </div>
      </section>
    </div>
  </div>
</template>

<style scoped>
.aa-page {
  max-width: 720px;
  width: 100%;
  justify-self: center;
  padding-bottom: 48px;
}

.aa-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 24px 0 24px;
}

.aa-title {
  font-size: 1.7rem;
  font-weight: 800;
  color: var(--color-heading);
  margin: 0 0 4px;
}

.aa-subtitle {
  font-size: 0.85rem;
  color: var(--color-text);
  opacity: 0.55;
  margin: 0;
  line-height: 1.45;
}

.aa-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.aa-card {
  padding: 18px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-background-soft);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.aa-card-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.aa-card-name {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.aa-card-title {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-heading);
}

.aa-card-key {
  font-family: ui-monospace, 'SF Mono', Menlo, monospace;
  font-size: 0.72rem;
  color: var(--color-text);
  opacity: 0.5;
}

.aa-label {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text);
  opacity: 0.55;
  margin-bottom: 6px;
}

.aa-breakpoints {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.aa-breakpoints .aa-label {
  width: 100%;
  margin-bottom: 0;
}

.aa-chip {
  font-size: 0.75rem;
  padding: 2px 8px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  color: var(--color-text);
}

.aa-muted {
  font-size: 0.78rem;
  color: var(--color-text);
  opacity: 0.55;
  margin: 0 0 6px;
}

.aa-save {
  margin-top: 8px;
}
</style>
