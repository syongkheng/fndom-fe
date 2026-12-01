<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useNav } from '@/hooks/useNav'
import { useToast } from '@/composables/useToast'
import HttpClient from '@/interceptors/HttpClient'
import { ApiRoute } from '@/constants/ApiRoute'
import { logStatusIcon } from '@/utilities/LogStatusIcon'
import { errorCount, type RecentRequestLog, type RequestLogDaySummary } from '@/utilities/RequestLogQuery'

const { t } = useI18n()
const nav = useNav()
const toast = useToast()

const requestId = ref('')
const recentLogs = ref<RecentRequestLog[]>([])
/** 4xx + 5xx over the kept days; null until (or unless) the summary loads */
const errors = ref<number | null>(null)
const keptDays = ref(7)

function search() {
  const id = requestId.value.trim()
  if (!id) return

  // 12 hex = current ids; 5 hex = ids in older log files
  if (!/^req_([0-9a-f]{12}|[0-9a-f]{5})$/i.test(id)) {
    toast.error(t('admin.logSearcher.invalidFormat'))
    return
  }

  nav.redirectTo('/admin/log-searcher', { query: { requestId: id } })
}

function openLog(id: string | null) {
  if (id) nav.redirectTo('/admin/log-searcher', { query: { requestId: id } })
}

function statusMeta(code: number | null) {
  if (code === null) return null
  const { level, icon } = logStatusIcon(code)
  return { statusClass: `lsc-status--${level}`, icon }
}

// Passive background fetches: on failure the card just shows less, the search box still works
onMounted(() => {
  HttpClient.get(ApiRoute.ADMIN.RECENT_REQUEST_LOGS(3))
    .then((res) => (recentLogs.value = res.data.data))
    .catch(() => {})
  HttpClient.get(ApiRoute.ADMIN.REQUEST_LOG_SUMMARY)
    .then((res) => {
      const days = res.data.data as RequestLogDaySummary[]
      keptDays.value = days.length || keptDays.value
      errors.value = errorCount(days)
    })
    .catch(() => {})
})
</script>

<template>
  <div class="log-search-card">
    <p class="log-search-title">{{ t('admin.logSearcher.cardTile') }}</p>

    <div class="log-search-bar">
      <el-input
        v-model="requestId"
        :placeholder="t('admin.logSearcher.placeholder')"
        clearable
        @keyup.enter="search"
      />
      <el-button type="primary" @click="search">
        {{ t('admin.logSearcher.search') }}
      </el-button>
    </div>

    <button
      v-if="errors !== null"
      type="button"
      class="lsc-errors"
      :class="{ 'lsc-errors--alert': errors > 0 }"
      @click="nav.redirectTo('/admin/log-searcher')"
    >
      {{ errors > 0 ? t('admin.logSearcher.errorsBadge', { n: errors, days: keptDays }) : t('admin.logSearcher.noErrors', { days: keptDays }) }}
    </button>

    <ul v-if="recentLogs.length" class="lsc-recent-list">
      <li
        v-for="(log, idx) in recentLogs"
        :key="idx"
        class="lsc-recent-row"
        :class="{ 'lsc-recent-row--link': !!log.requestId }"
        @click="openLog(log.requestId)"
      >
        <el-icon v-if="statusMeta(log.statusCode)" :class="statusMeta(log.statusCode)!.statusClass" class="lsc-status-icon">
          <component :is="statusMeta(log.statusCode)!.icon" />
        </el-icon>
        <span class="lsc-recent-method">{{ log.method }}</span>
        <span class="lsc-recent-path">{{ log.path }}</span>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.log-search-card {
  display: inline-flex;
  flex-direction: column;
  align-items: stretch;
  width: 100%;
  height: 100%;
  box-sizing: border-box;
  padding: 14px 16px;
  border-radius: var(--radius);
  background: var(--color-background-soft);
  border: 1px solid var(--color-border);
}

.log-search-title {
  font-size: 0.72rem;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--color-text);
  opacity: 0.5;
  margin-bottom: 10px;
}

.log-search-bar {
  display: flex;
  gap: 8px;
}

.lsc-errors {
  align-self: flex-start;
  margin-top: 10px;
  padding: 2px 10px;
  border-radius: 999px;
  border: 1px solid var(--el-color-success-light-7);
  background: var(--el-color-success-light-9);
  color: var(--el-color-success-dark-2);
  font: inherit;
  font-size: 0.74rem;
  font-weight: 600;
  cursor: pointer;
}

.lsc-errors--alert {
  border-color: var(--el-color-danger-light-7);
  background: var(--el-color-danger-light-9);
  color: var(--el-color-danger-dark-2);
}

.lsc-recent-row--link {
  cursor: pointer;
}

.lsc-recent-row--link:hover .lsc-recent-path {
  color: var(--el-color-primary);
}

.lsc-recent-list {
  list-style: none;
  margin: 12px 0 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.lsc-recent-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.76rem;
  font-family: monospace;
  color: var(--color-text);
  opacity: 0.75;
  white-space: nowrap;
  overflow: hidden;
}

.lsc-status-icon {
  flex-shrink: 0;
  font-size: 0.85rem;
}

.lsc-status--success { color: var(--el-color-success); }
.lsc-status--warning { color: var(--el-color-warning); }
.lsc-status--danger { color: var(--el-color-danger); }

.lsc-recent-method {
  font-weight: 700;
  flex-shrink: 0;
}

.lsc-recent-path {
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
