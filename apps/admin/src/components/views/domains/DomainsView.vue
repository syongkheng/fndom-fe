<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import PageBackButton from '@shared/components/common/PageBackButton.vue'
import HttpClient from '@shared/interceptors/HttpClient'
import { ApiRoute } from '@shared/constants/ApiRoute'
import type { Domain, DomainChange, DomainList } from '@/interfaces/domain.model'

/** One DNS label, as qindom accepts it. The server decides; this only answers sooner. */
const LABEL = /^[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?$/
const NAME_MAX_LENGTH = 63
/** The confirm button appears under the finger: ignore presses this long, so a double tap can't confirm. */
const CONFIRM_DELAY_MS = 500
const PROVIDERS = ['vercel', 'cloudflare'] as const
const GOOD_STATES = ['verified', 'ok']
/** Where the names being removed are remembered: Vercel and DNS alone can't tell a half removal from a half add. */
const REMOVING_KEY = 'admin.domains.removing'

type Action = 'add' | 'remove'

const { t } = useI18n()

const list = ref<DomainList | null>(null)
const loading = ref(true)
const loadError = ref<'loadFailed' | 'tooMany' | null>(null)

const newName = ref('')
const formError = ref('')
/** The name being added or removed; one change at a time. */
const busy = ref('')
const outcome = ref<{ action: Action; change: DomainChange } | null>(null)
const changeError = ref('')

const removing = ref<Domain | null>(null)
const typed = ref('')
const confirmArmed = ref(false)
let armTimer: ReturnType<typeof setTimeout> | undefined

function readRemoving(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(REMOVING_KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((name) => typeof name === 'string') : []
  } catch {
    return []
  }
}
/** Removals started in this browser and not finished. */
const halfRemoved = ref(readRemoving())

function markRemoving(name: string, unfinished: boolean) {
  const others = halfRemoved.value.filter((n) => n !== name)
  halfRemoved.value = unfinished ? [...others, name] : others
  try {
    localStorage.setItem(REMOVING_KEY, JSON.stringify(halfRemoved.value))
  } catch {
    // storage blocked or full: remembered until the page is left
  }
}

const apex = computed(() => list.value?.apex ?? '')
const typedMatches = computed(() => typed.value.trim().toLowerCase() === removing.value?.name)
const finished = computed(
  () => !!outcome.value && PROVIDERS.every((p) => outcome.value!.change[p] === 'done'),
)
const retryable = computed(
  () => !!outcome.value && PROVIDERS.some((p) => outcome.value!.change[p] === 'failed'),
)

const statusOf = (err: unknown) => (err as { response?: { status?: number } })?.response?.status
const errorKey = (status?: number) =>
  status === 429 ? 'tooMany' : status === 403 ? 'locked' : status === 400 ? 'format' : 'failed'

async function load() {
  loading.value = true
  loadError.value = null
  try {
    const res = await HttpClient.get(ApiRoute.ADMIN.DOMAINS)
    list.value = res.data.data
  } catch (err) {
    list.value = null
    loadError.value = statusOf(err) === 429 ? 'tooMany' : 'loadFailed'
  } finally {
    loading.value = false
  }
}

async function change(action: Action, name: string) {
  if (busy.value) return
  busy.value = name
  outcome.value = null
  changeError.value = ''
  // remembered before asking, in case the answer never arrives; adding the name again cancels it
  markRemoving(name, action === 'remove')
  try {
    const res =
      action === 'add'
        ? await HttpClient.post(ApiRoute.ADMIN.DOMAINS, { name })
        : await HttpClient.post(ApiRoute.ADMIN.DELETE_DOMAIN(name), {})
    outcome.value = { action, change: res.data.data }
    if (action === 'add' && finished.value) newName.value = ''
    if (action === 'remove' && finished.value) markRemoving(name, false)
  } catch (err) {
    changeError.value = t(`admin.domains.errors.${errorKey(statusOf(err))}`)
  } finally {
    busy.value = ''
  }
  await load()
}

function add() {
  const name = newName.value.trim().toLowerCase()
  if (!name) formError.value = t('admin.domains.errors.empty')
  else if (name.startsWith('_') || list.value?.lockedNames.includes(name))
    formError.value = t('admin.domains.errors.locked')
  else if (!LABEL.test(name) || name.startsWith('xn--'))
    formError.value = t('admin.domains.errors.format')
  else {
    formError.value = ''
    void change('add', name)
  }
}

function askToRemove(domain: Domain) {
  removing.value = domain
  typed.value = ''
  confirmArmed.value = false
  clearTimeout(armTimer)
  armTimer = setTimeout(() => (confirmArmed.value = true), CONFIRM_DELAY_MS)
}

function remove() {
  const domain = removing.value
  if (!domain || !confirmArmed.value || !typedMatches.value) return
  removing.value = null
  void change('remove', domain.name)
}

/** Which change the row's "Finish" button completes, if any. */
function unfinished(domain: Domain): Action | null {
  if (domain.locked) return null
  if (halfRemoved.value.includes(domain.name)) return 'remove'
  return domain.vercel === 'missing' || domain.cloudflare === 'missing' ? 'add' : null
}

/** Finishing a removal takes a site down, so it asks for the name like any other removal. */
function finish(domain: Domain) {
  if (unfinished(domain) === 'remove') askToRemove(domain)
  else void change('add', domain.name)
}

onMounted(load)
onBeforeUnmount(() => clearTimeout(armTimer))
</script>

<template>
  <div class="domains">
    <header class="domains-header">
      <PageBackButton />
      <div class="domains-header-text">
        <h1>{{ t('admin.domains.title') }}</h1>
        <p>{{ t('admin.domains.subtitle') }}</p>
      </div>
      <el-button :loading="loading" @click="load">{{ t('admin.domains.refresh') }}</el-button>
    </header>

    <el-skeleton v-if="loading && !list" :rows="6" animated />

    <div v-else-if="loadError" class="state">
      <p>{{ t(`admin.domains.${loadError}`) }}</p>
      <el-button @click="load">{{ t('admin.domains.retry') }}</el-button>
    </div>

    <section v-else-if="list && !list.configured" class="bp-panel panel not-configured">
      <h2>{{ t('admin.domains.notConfiguredTitle') }}</h2>
      <p>{{ t('admin.domains.notConfigured') }}</p>
      <ul>
        <li v-for="name in list.missing" :key="name">
          <code>{{ name }}</code>
        </li>
      </ul>
    </section>

    <template v-else-if="list">
      <form class="bp-panel panel add" novalidate @submit.prevent="add">
        <label for="new-domain">{{ t('admin.domains.addLabel') }}</label>
        <div class="add-row">
          <el-input
            id="new-domain"
            v-model="newName"
            :maxlength="NAME_MAX_LENGTH"
            autocapitalize="off"
            autocorrect="off"
            :spellcheck="false"
            @input="formError = ''"
          >
            <template #append>.{{ apex }}</template>
          </el-input>
          <el-button type="primary" native-type="submit" :loading="!!busy" :disabled="!!busy">
            {{ t('admin.domains.add') }}
          </el-button>
        </div>
        <p v-if="formError" class="error" role="alert">{{ formError }}</p>
        <p class="hint">{{ t('admin.domains.mainSiteNote') }}</p>
      </form>

      <p v-if="changeError" class="bp-panel panel error" role="alert">{{ changeError }}</p>

      <section v-if="outcome" class="bp-panel panel outcome" role="status">
        <h2>
          {{
            t(`admin.domains.outcome.${outcome.action}${finished ? 'Done' : 'Unfinished'}`, {
              host: outcome.change.hostname,
            })
          }}
        </h2>
        <ul>
          <li v-for="p in PROVIDERS" :key="p">
            {{ t(`admin.domains.provider.${p}`) }}:
            {{ t(`admin.domains.step.${outcome.change[p]}`) }}
          </li>
        </ul>
        <el-button
          v-if="retryable"
          class="retry-change"
          :disabled="!!busy"
          @click="change(outcome.action, outcome.change.name)"
        >
          {{ t('admin.domains.retry') }}
        </el-button>
      </section>

      <p v-if="!list.domains.length" class="state">{{ t('admin.domains.empty') }}</p>
      <ul v-else class="domain-list">
        <li v-for="domain in list.domains" :key="domain.hostname" class="domain">
          <div class="domain-main">
            <span class="hostname">{{ domain.hostname }}</span>
            <span class="tags">
              <el-tag
                v-for="p in PROVIDERS"
                :key="p"
                size="small"
                :type="GOOD_STATES.includes(domain[p]) ? 'success' : 'warning'"
              >
                {{ t(`admin.domains.provider.${p}`) }}:
                {{ t(`admin.domains.state.${domain[p]}`) }}
              </el-tag>
              <el-tag v-if="domain.locked" size="small" type="info">
                {{ t('admin.domains.locked') }}
              </el-tag>
            </span>
          </div>
          <div v-if="!domain.locked" class="actions">
            <el-button
              v-if="unfinished(domain)"
              class="finish"
              :disabled="!!busy"
              @click="finish(domain)"
            >
              {{ t(`admin.domains.finish.${unfinished(domain)}`) }}
            </el-button>
            <el-button
              class="remove"
              :loading="busy === domain.name"
              :disabled="!!busy"
              @click="askToRemove(domain)"
            >
              {{ t('admin.domains.remove') }}
            </el-button>
          </div>
        </li>
      </ul>
    </template>
  </div>

  <el-dialog
    :model-value="!!removing"
    :title="t('admin.domains.removeTitle', { host: removing?.hostname ?? '' })"
    width="min(420px, 92vw)"
    class="confirm-remove"
    @close="removing = null"
  >
    <p>{{ t('admin.domains.removeConsequence') }}</p>
    <p class="type-name">{{ t('admin.domains.typeName', { name: removing?.name ?? '' }) }}</p>
    <el-input
      v-model="typed"
      :maxlength="NAME_MAX_LENGTH"
      autocapitalize="off"
      autocorrect="off"
      :spellcheck="false"
      :aria-label="t('admin.domains.typeName', { name: removing?.name ?? '' })"
      @keyup.enter="remove"
    />
    <template #footer>
      <div class="dialog-footer">
        <el-button @click="removing = null">{{ t('common.cancel') }}</el-button>
        <el-button type="danger" :disabled="!confirmArmed || !typedMatches" @click="remove">
          {{ t('admin.domains.confirmRemove') }}
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>

<style scoped>
.domains {
  display: flex;
  flex-direction: column;
  gap: 12px;
  width: 100%;
  min-width: 0;
  max-width: 860px;
  padding-bottom: 48px;
}

.domains-header {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding-top: 24px;
}

.domains-header-text {
  flex: 1;
  min-width: 0;
}

h1 {
  font-size: 1.4rem;
  font-weight: 800;
  color: var(--color-heading);
}

h2 {
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-heading);
  overflow-wrap: anywhere;
}

.domains-header p,
.hint,
.state {
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.panel {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 16px;
}

.add {
  align-items: stretch;
}

.add label {
  font-weight: 700;
  color: var(--color-heading);
}

.add-row {
  display: flex;
  gap: 8px;
}

.add-row .el-input {
  flex: 1;
  min-width: 0;
}

.add :deep(.el-input__wrapper),
.confirm-remove :deep(.el-input__wrapper) {
  min-height: 44px;
}

.el-button {
  min-height: 44px;
}

.domains-header :deep(.page-back) {
  width: 44px;
  height: 44px;
}

.error {
  color: var(--color-danger);
}

.outcome ul,
.not-configured ul {
  margin: 0;
  padding-left: 16px;
}

.state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 32px 0;
  text-align: center;
}

.domain-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 0;
  list-style: none;
}

.domain {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-sm);
  background: var(--color-background-soft);
}

.domain-main {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 8px;
  min-width: 0;
}

.hostname {
  font-weight: 700;
  color: var(--color-heading);
  overflow-wrap: anywhere;
}

.tags,
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.actions .el-button + .el-button {
  margin-left: 0;
}

.type-name {
  margin: 12px 0 8px;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 600px) {
  .add-row {
    flex-direction: column;
  }

  .actions {
    width: 100%;
    justify-content: flex-end;
  }
}
</style>
