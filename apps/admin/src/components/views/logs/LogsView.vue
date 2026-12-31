<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import PageBackButton from '@shared/components/common/PageBackButton.vue'
import { useToast } from '@shared/composables/useToast'
import HttpClient from '@shared/interceptors/HttpClient'
import { ApiRoute } from '@shared/constants/ApiRoute'
import type { RequestLog, RequestLogDay, RequestLogPage } from '@/interfaces/requestLog.model'

const SEARCH_DEBOUNCE_MS = 300
/** qindom refuses a longer search. */
const SEARCH_MAX_LENGTH = 200
const STATUSES = ['errors', '4xx', '5xx', 'all'] as const
const METHODS = ['GET', 'POST']
/** qindom's usual labels; any other site is listed by its host name, which can be typed in. */
const SOURCES = [
  'main',
  'budget',
  'house',
  'wedding',
  'admin',
  'shortcut',
  'phone',
  'health',
  'direct',
]
const HTTP_TOO_MANY_REQUESTS = 429

const { t, locale } = useI18n()
const toast = useToast()
const route = useRoute()
const router = useRouter()

const linkedId = () => (typeof route.query.requestId === 'string' ? route.query.requestId : '')

const search = ref(linkedId())
// a linked request may have succeeded, so look through everything for it
const status = ref<(typeof STATUSES)[number]>(search.value ? 'all' : 'errors')
const method = ref('')
/** '' = any. */
const source = ref('')
/** '' = every day kept. */
const date = ref('')

const days = ref<RequestLogDay[]>([])
const items = ref<RequestLog[]>([])
const nextCursor = ref<string | null>(null)
const loading = ref(true)
const loadingMore = ref(false)
const error = ref<'loadFailed' | 'tooMany' | null>(null)
const openKey = ref('')
/** Only the newest search may write its answer. */
let latest = 0
let debounce: ReturnType<typeof setTimeout> | undefined

const keyOf = (log: RequestLog) => `${log.id}:${log.t}`

async function load(cursor?: string) {
  const request = ++latest
  if (cursor) loadingMore.value = true
  else {
    loading.value = true
    items.value = []
    nextCursor.value = null
  }
  error.value = null
  try {
    const q = search.value.trim()
    const res = await HttpClient.get(ApiRoute.ADMIN.REQUEST_LOGS, {
      params: {
        status: status.value,
        ...(q ? { q } : {}),
        ...(method.value ? { method: method.value } : {}),
        ...(source.value ? { source: source.value } : {}),
        ...(date.value ? { date: date.value } : {}),
        ...(cursor ? { cursor } : {}),
      },
    })
    if (request !== latest) return
    const page: RequestLogPage = res.data.data
    items.value = cursor ? [...items.value, ...page.items] : page.items
    nextCursor.value = page.nextCursor
    const linked = page.items.find((log) => log.id === linkedId())
    if (linked && !cursor) openKey.value = keyOf(linked)
  } catch (err) {
    if (request !== latest) return
    const code = (err as { response?: { status?: number } })?.response?.status
    error.value = code === HTTP_TOO_MANY_REQUESTS ? 'tooMany' : 'loadFailed'
  } finally {
    if (request === latest) {
      loading.value = false
      loadingMore.value = false
    }
  }
}

/** The day chips' counts. The list works without them, so a failure only leaves them out. */
async function loadDays() {
  try {
    const res = await HttpClient.get(ApiRoute.ADMIN.REQUEST_LOG_SUMMARY)
    days.value = res.data.data.days
  } catch {
    days.value = []
  }
}

function refresh() {
  void loadDays()
  void load()
}

function onSearch() {
  clearTimeout(debounce)
  debounce = setTimeout(() => {
    // the address no longer says what is on screen
    if (linkedId() && linkedId() !== search.value.trim()) void router.replace({ query: {} })
    void load()
  }, SEARCH_DEBOUNCE_MS)
}

watch([status, method, source, date], () => {
  clearTimeout(debounce)
  void load()
})

watch(linkedId, (id) => {
  if (!id || id === search.value.trim()) return
  search.value = id
  status.value = 'all'
  date.value = ''
  method.value = ''
  source.value = ''
  void load()
})

async function copyId(id: string) {
  try {
    await navigator.clipboard.writeText(id)
    toast.success(t('admin.logs.copied'))
  } catch {
    toast.error(t('admin.logs.copyFailed'))
  }
}

const dateLocale = computed(() => (locale.value === 'zh' ? 'zh-CN' : 'en-GB'))
/** Times and days are Singapore's, as the log files are. */
const formatTime = (ms: number) =>
  new Date(ms).toLocaleString(dateLocale.value, {
    timeZone: 'Asia/Singapore',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
const formatDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString(dateLocale.value, {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
const tone = (code: number) => (code >= 500 ? 'server' : code >= 400 ? 'client' : 'ok')

onMounted(refresh)
onBeforeUnmount(() => clearTimeout(debounce))
</script>

<template>
  <div class="logs">
    <header class="logs-header">
      <PageBackButton />
      <div class="logs-header-text">
        <h1>{{ t('admin.logs.title') }}</h1>
        <p>{{ t('admin.logs.subtitle') }}</p>
      </div>
      <el-button :loading="loading" @click="refresh">{{ t('admin.logs.refresh') }}</el-button>
    </header>

    <el-input
      v-model="search"
      class="logs-search"
      clearable
      :maxlength="SEARCH_MAX_LENGTH"
      :placeholder="t('admin.logs.search')"
      :aria-label="t('admin.logs.search')"
      @input="onSearch"
      @clear="onSearch"
    />

    <div class="chips" role="group" :aria-label="t('admin.logs.statusFilter')">
      <button
        v-for="s in STATUSES"
        :key="s"
        type="button"
        class="chip"
        :class="{ active: status === s }"
        :aria-pressed="status === s"
        @click="status = s"
      >
        {{ t(`admin.logs.status.${s}`) }}
      </button>
    </div>

    <div class="chips" role="group" :aria-label="t('admin.logs.methodFilter')">
      <button
        v-for="m in ['', ...METHODS]"
        :key="m"
        type="button"
        class="chip"
        :class="{ active: method === m }"
        :aria-pressed="method === m"
        @click="method = m"
      >
        {{ m || t('admin.logs.anyMethod') }}
      </button>
    </div>

    <el-select
      v-model="source"
      class="logs-source"
      filterable
      allow-create
      default-first-option
      :aria-label="t('admin.logs.source')"
      :empty-values="[null, undefined]"
    >
      <el-option value="" :label="t('admin.logs.anySource')" />
      <el-option v-for="s in SOURCES" :key="s" :value="s" :label="s" />
    </el-select>

    <div class="chips" role="group" :aria-label="t('admin.logs.dayFilter')">
      <button
        type="button"
        class="chip"
        :class="{ active: date === '' }"
        :aria-pressed="date === ''"
        @click="date = ''"
      >
        {{ t('admin.logs.allDays') }}
      </button>
      <button
        v-for="d in days"
        :key="d.date"
        type="button"
        class="chip day-chip"
        :class="{ active: date === d.date }"
        :aria-pressed="date === d.date"
        @click="date = d.date"
      >
        {{ formatDay(d.date) }}
        <span v-if="d.clientErrors + d.serverErrors" class="chip-count">
          {{ t('admin.logs.errorCount', d.clientErrors + d.serverErrors) }}
        </span>
      </button>
    </div>

    <el-skeleton v-if="loading" :rows="6" animated />

    <template v-else>
      <ul v-if="items.length" class="log-list">
        <li v-for="log in items" :key="keyOf(log)" class="log">
          <button
            type="button"
            class="log-row"
            :aria-expanded="openKey === keyOf(log)"
            @click="openKey = openKey === keyOf(log) ? '' : keyOf(log)"
          >
            <span class="status" :class="tone(log.status)">{{ log.status }}</span>
            <span class="method">{{ log.method }}</span>
            <span class="source" :title="t('admin.logs.source')">{{ log.source ?? '—' }}</span>
            <span class="path">{{ log.path }}</span>
            <span class="when">{{ formatTime(log.t) }} · {{ log.ms }} ms</span>
          </button>

          <div v-if="openKey === keyOf(log)" class="detail">
            <div class="id-row">
              <code>{{ log.id }}</code>
              <el-button size="small" @click="copyId(log.id)">{{
                t('admin.logs.copyId')
              }}</el-button>
            </div>
            <dl>
              <dt>{{ t('admin.logs.errorCode') }}</dt>
              <dd>{{ log.errorCode ?? '—' }}</dd>
              <dt>{{ t('admin.logs.source') }}</dt>
              <dd>{{ log.source ?? '—' }}</dd>
              <dt>{{ t('admin.logs.user') }}</dt>
              <dd>{{ log.userId ?? '—' }}</dd>
              <dt>IP</dt>
              <dd>{{ log.ip }}</dd>
            </dl>
            <pre v-if="log.error">{{ log.error }}</pre>
          </div>
        </li>
      </ul>

      <div v-else-if="!error" class="state">
        <p class="state-title">{{ t('admin.logs.empty') }}</p>
        <p>{{ t('admin.logs.emptyHint') }}</p>
      </div>

      <div v-if="error" class="state">
        <p>{{ t(`admin.logs.${error}`) }}</p>
        <el-button @click="load()">{{ t('admin.logs.retry') }}</el-button>
      </div>

      <el-button
        v-if="nextCursor"
        class="more"
        :loading="loadingMore"
        @click="load(nextCursor ?? undefined)"
      >
        {{ t('admin.logs.more') }}
      </el-button>
    </template>
  </div>
</template>

<style scoped>
.logs {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  min-width: 0;
  max-width: 960px;
  padding-bottom: 48px;
}

.logs-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding-top: 24px;
}

.logs-header-text {
  flex: 1;
  min-width: 0;
}

h1 {
  font-size: 1.4rem;
  font-weight: 800;
  color: var(--color-heading);
}

.logs-header p,
.state {
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.logs-search :deep(.el-input__wrapper),
.logs-source :deep(.el-select__wrapper) {
  min-height: 44px;
}

.logs-source {
  max-width: 240px;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 16px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-background-soft);
  color: var(--color-text);
  font: inherit;
  font-size: 0.82rem;
  cursor: pointer;
}

.chip.active {
  border-color: var(--color-primary);
  background: var(--color-primary);
  color: var(--color-on-primary);
}

.chip-count {
  font-size: 0.75rem;
}

.log-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0;
  list-style: none;
}

.log {
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-background-soft);
}

.log-row {
  display: grid;
  grid-template-columns: auto 4.5rem 6rem minmax(0, 1fr) auto;
  align-items: center;
  gap: 8px;
  width: 100%;
  min-height: 44px;
  padding: 8px 12px;
  border: 0;
  background: none;
  color: inherit;
  font: inherit;
  font-size: 0.82rem;
  text-align: left;
  cursor: pointer;
}

.status {
  min-width: 40px;
  padding: 0 8px;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-weight: 800;
  text-align: center;
}

.status.server {
  color: var(--color-danger);
}

.status.client {
  color: var(--color-primary);
}

.status.ok {
  color: var(--color-success);
}

.method {
  font-weight: 700;
}

.source {
  overflow-wrap: anywhere;
  color: var(--color-text-secondary);
}

.path,
code,
pre {
  font-family: ui-monospace, 'SF Mono', Menlo, monospace;
}

.path {
  overflow-wrap: anywhere;
}

.when {
  font-size: 0.75rem;
  color: var(--color-text-secondary);
}

.detail {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  border-top: 1px solid var(--color-border);
  font-size: 0.82rem;
}

.id-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.id-row code {
  overflow-wrap: anywhere;
}

dl {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr);
  gap: 4px 12px;
}

dt {
  color: var(--color-text-secondary);
}

dd {
  overflow-wrap: anywhere;
}

pre {
  max-height: 320px;
  overflow: auto;
  padding: 12px;
  border-radius: var(--radius-sm);
  background: var(--color-background-mute);
  font-size: 0.75rem;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px 0;
  text-align: center;
}

.state-title {
  font-weight: 700;
  color: var(--color-heading);
}

.more {
  align-self: center;
}

@media (max-width: 600px) {
  .logs .el-button {
    min-height: 44px;
  }

  /* the round one would otherwise be stretched tall */
  .logs-header :deep(.page-back) {
    width: 44px;
    height: 44px;
  }

  .log-row {
    grid-template-columns: auto 4.5rem minmax(0, 1fr);
  }

  .path,
  .when {
    grid-column: 1 / -1;
  }
}
</style>
