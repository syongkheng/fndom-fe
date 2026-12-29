<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import EmptyState from '@shared/components/common/EmptyState.vue'
import { useToast } from '@shared/composables/useToast'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import ConfirmDialog from './ConfirmDialog.vue'
import NotesUnlockDialog from './NotesUnlockDialog.vue'

const REFRESH_MS = 10_000

const { t, locale } = useI18n()
const toast = useToast()
const store = useGuestbookAdminStore()

const tab = ref('messages')
const pending = ref<{
  kind: 'message' | 'guest'
  id: number
  name: string
  /** A secret note goes with it, which the question says. */
  note: boolean
} | null>(null)

const tabs = computed(() => [
  {
    label: t('guestbook.admin.messages', { n: store.messages.length }),
    value: 'messages',
  },
  { label: t('guestbook.admin.guests', { n: store.guests.length }), value: 'guests' },
])
const newestFirst = computed(() => [...store.messages].reverse())

/** Only the couple's account is offered the notes; the server holds to that. */
const isCouple = computed(() => !!store.event?.isCouple)
const unlocked = computed(() => !!store.event && store.unlockedFor(store.event.id))

/** The notes the couple have asked to read. The rest stay covered: this page may be up on a screen. */
const reading = ref(new Set<number>())
/** The note whose reading is waiting for a code. */
const unlocking = ref<number | null>(null)
function toggleNote(id: number) {
  if (!unlocked.value) unlocking.value = id
  else if (!reading.value.delete(id)) reading.value.add(id)
}
function open() {
  if (unlocking.value !== null) reading.value.add(unlocking.value)
  unlocking.value = null
}
// locked again: the next unlock starts with every note covered
watch(unlocked, (on) => {
  if (!on) reading.value.clear()
})

const question = computed(() => {
  const target = pending.value
  const key = target?.kind === 'guest' ? 'confirmGuest' : 'confirmMessage'
  const asked = t(`guestbook.admin.${key}`, { name: target?.name ?? '' })
  return target?.note ? `${asked} ${t('guestbook.admin.confirmNoteToo')}` : asked
})
const hasNote = (guestId: number) =>
  store.messages.some((m) => m.guestId === guestId && m.hasPrivateText)

async function run(task: () => Promise<unknown>, failure = 'guestbook.admin.actionFailed') {
  try {
    await task()
  } catch {
    toast.error(t(failure))
  }
}

const root = ref<HTMLElement | null>(null)
/** The last automatic refresh failed, so what is shown may be old. */
const stale = ref(false)
let refreshing = false
let timer: ReturnType<typeof setInterval> | undefined

async function refresh() {
  // not while hidden, and never under an open question
  if (document.hidden || pending.value || refreshing) return
  refreshing = true
  try {
    await store.loadPeople()
    stale.value = false
  } catch {
    stale.value = true
  } finally {
    refreshing = false
  }
}

/** New rows arrive on top: keep the one being read where it is. */
watch(
  () => [store.messages, store.guests],
  () => {
    const list = root.value?.querySelector('.rows')
    if (!list || list.getBoundingClientRect().top >= 0) return
    const row = [...list.children].find((el) => el.getBoundingClientRect().bottom > 0)
    if (!row) return
    const before = row.getBoundingClientRect().top
    void nextTick(() => {
      if (row.isConnected) window.scrollBy(0, row.getBoundingClientRect().top - before)
    })
  },
)

onMounted(() => {
  timer = setInterval(() => void refresh(), REFRESH_MS)
  document.addEventListener('visibilitychange', refresh)
})
onUnmounted(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', refresh)
})

function remove() {
  const target = pending.value
  pending.value = null
  if (!target) return
  void run(() =>
    target.kind === 'message' ? store.deleteMessage(target.id) : store.removeGuest(target.id),
  )
}

const download = () =>
  run(async () => {
    const url = URL.createObjectURL(await store.exportCsv())
    const link = document.createElement('a')
    link.href = url
    link.download = 'guestbook.csv'
    link.click()
    URL.revokeObjectURL(url)
  }, 'guestbook.admin.exportFailed')

const time = (ms: number) => new Date(ms).toLocaleString(locale.value)
</script>

<template>
  <section ref="root" class="bp-panel moderation">
    <div class="moderation-head">
      <el-segmented v-model="tab" :options="tabs" size="large" />
      <div class="moderation-actions">
        <button type="button" class="bp-btn moderation-btn" @click="run(store.loadPeople)">
          {{ t('guestbook.admin.refresh') }}
        </button>
        <button type="button" class="bp-btn moderation-btn" @click="download">
          {{ t('guestbook.admin.export') }}
        </button>
      </div>
    </div>

    <div class="moderation-notes">
      <p>{{ t(`guestbook.admin.${unlocked ? 'exportWithNotes' : 'exportWithoutNotes'}`) }}</p>
      <button v-if="unlocked" type="button" class="bp-btn moderation-btn" @click="store.lock">
        {{ t('guestbook.admin.lockNow') }}
      </button>
    </div>

    <p v-if="stale" class="moderation-stale" role="status">
      {{ t('guestbook.admin.refreshFailed') }}
    </p>

    <template v-if="tab === 'messages'">
      <EmptyState
        icon="clipboard"
        v-if="!store.messages.length"
        :title="t('guestbook.admin.noMessages')"
      />
      <ul v-else class="rows">
        <li v-for="m in newestFirst" :key="m.id" class="row">
          <div class="row-body">
            <div class="row-meta">
              <strong>{{ m.nickname }}</strong>
              <span>{{ time(m.createdAt) }}</span>
              <span v-if="m.isHidden" class="bp-label">{{ t('guestbook.admin.hidden') }}</span>
            </div>
            <p v-if="m.publicText" class="row-text">{{ m.publicText }}</p>
            <div v-if="m.hasPrivateText" class="row-private">
              <small>{{ t('guestbook.admin.privateNote') }}</small>
              <span v-if="!isCouple" class="row-closed">
                {{ t('guestbook.admin.coupleOnly') }}
              </span>
              <span v-else-if="unlocked && m.noteUnreadable" class="row-closed">
                {{ t('guestbook.admin.noteUnreadable') }}
              </span>
              <template v-else>
                <button
                  type="button"
                  class="bp-btn moderation-btn"
                  :aria-expanded="reading.has(m.id)"
                  @click="toggleNote(m.id)"
                >
                  {{
                    t(reading.has(m.id) ? 'guestbook.admin.closeNote' : 'guestbook.admin.readNote')
                  }}
                </button>
                <p v-if="reading.has(m.id) && m.privateText" class="row-text">
                  {{ m.privateText }}
                </p>
              </template>
            </div>
          </div>
          <div class="row-actions">
            <button
              type="button"
              class="bp-btn moderation-btn"
              @click="run(() => store.setHidden(m.id, !m.isHidden))"
            >
              {{ t(m.isHidden ? 'guestbook.admin.show' : 'guestbook.admin.hide') }}
            </button>
            <button
              type="button"
              class="bp-btn moderation-btn destructive"
              @click="
                pending = {
                  kind: 'message',
                  id: m.id,
                  name: m.nickname,
                  note: m.hasPrivateText,
                }
              "
            >
              {{ t('common.delete') }}
            </button>
          </div>
        </li>
      </ul>
    </template>

    <template v-else>
      <EmptyState
        icon="clipboard"
        v-if="!store.guests.length"
        :title="t('guestbook.admin.noGuests')"
      />
      <ul v-else class="rows">
        <li v-for="g in store.guests" :key="g.id" class="row">
          <div class="row-body">
            <div class="row-meta">
              <strong>{{ g.nickname }}</strong>
              <span>{{ t('guestbook.admin.messageCount', { n: g.messageCount }) }}</span>
            </div>
          </div>
          <div class="row-actions">
            <button
              type="button"
              class="bp-btn moderation-btn destructive"
              @click="pending = { kind: 'guest', id: g.id, name: g.nickname, note: hasNote(g.id) }"
            >
              {{ t('guestbook.admin.removeGuest') }}
            </button>
          </div>
        </li>
      </ul>
    </template>

    <ConfirmDialog
      :open="!!pending"
      :message="question"
      @confirm="remove"
      @cancel="pending = null"
    />
    <NotesUnlockDialog
      v-if="store.event"
      :open="unlocking !== null"
      :event-id="store.event.id"
      :email="store.event.coupleEmail"
      @unlocked="open"
      @close="unlocking = null"
    />
  </section>
</template>

<style scoped>
.moderation {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}

.moderation-head {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 12px;
}

.moderation-actions,
.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.moderation-btn {
  min-height: 44px;
}

.moderation-notes {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.moderation-notes p {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.row-closed {
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.moderation-stale {
  margin: 0;
  color: var(--color-danger);
}

.destructive,
.destructive:hover:not(:disabled) {
  color: var(--color-danger);
  border-color: var(--color-danger);
}

/* apart from Hide, so one is not pressed for the other */
.row-actions .destructive:not(:first-child) {
  margin-left: 16px;
}

.rows {
  margin: 0;
  padding: 0;
  list-style: none;
}

.row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 0;
  border-top: 1px solid var(--color-divider);
}

.row-body {
  flex: 1;
  min-width: 220px;
}

.row-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.row-meta strong {
  color: var(--color-heading);
}

.row-text {
  margin: 8px 0 0;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.row-private {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 4px 12px;
  margin-top: 8px;
  padding: 4px 12px;
  border-radius: var(--radius-sm);
  background: var(--color-background-mute);
}

.row-private small {
  font-weight: 700;
  color: var(--color-text-secondary);
}

.row-private .row-text {
  width: 100%;
  margin: 0 0 4px;
}
</style>
