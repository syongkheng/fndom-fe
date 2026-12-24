<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '@/composables/useToast'
import { MAX_TABLE_COUNT, TITLE_MAX_LENGTH } from '@/constants/Guestbook'
import { failureOf } from '@/stores/guestbookGuest'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import { isBlank, textLength } from '@/utilities/guestbook/text'

const { t } = useI18n()
const toast = useToast()
const store = useGuestbookAdminStore()

const title = ref('')
const tableCount = ref(10)
const saving = ref(false)

watch(
  () => [store.event?.title, store.event?.tableCount] as const,
  ([savedTitle, savedCount]) => {
    if (savedTitle !== undefined) title.value = savedTitle
    if (savedCount !== undefined) tableCount.value = savedCount
  },
  { immediate: true },
)

const canSave = computed(
  () => !isBlank(title.value) && textLength(title.value.trim()) <= TITLE_MAX_LENGTH,
)

async function save(changes: Parameters<typeof store.save>[0]) {
  saving.value = true
  try {
    await store.save(changes)
    toast.success(t('guestbook.admin.saved'))
  } catch (error) {
    const { code, typeOfError } = failureOf(error)
    const inUse = code === 'invalid_request_tableCount' && typeOfError === 'limit'
    toast.error(t(inUse ? 'guestbook.admin.tablesInUse' : 'guestbook.admin.saveFailed'))
  } finally {
    saving.value = false
  }
}

const submit = () => {
  if (canSave.value) void save({ title: title.value.trim(), tableCount: tableCount.value })
}
</script>

<template>
  <section class="bp-panel settings">
    <h2>{{ t('guestbook.admin.settings') }}</h2>
    <p v-if="!store.event" class="settings-hint">{{ t('guestbook.admin.setup') }}</p>

    <form class="settings-form" @submit.prevent="submit">
      <label class="settings-field">
        <span>{{ t('guestbook.admin.title') }}</span>
        <el-input v-model="title" size="large" />
      </label>
      <label class="settings-field">
        <span>{{ t('guestbook.admin.tableCount') }}</span>
        <el-input-number
          v-model="tableCount"
          size="large"
          :min="1"
          :max="MAX_TABLE_COUNT"
          :precision="0"
          :value-on-clear="1"
        />
      </label>
      <button
        type="submit"
        class="bp-btn bp-btn--primary settings-save"
        :disabled="!canSave || saving"
      >
        {{ t(store.event ? 'common.save' : 'guestbook.admin.create') }}
      </button>
    </form>

    <template v-if="store.event">
      <label class="settings-switch">
        <el-switch
          :model-value="store.event.isOpen"
          :disabled="saving"
          :aria-label="t('guestbook.admin.open')"
          @change="save({ isOpen: !store.event.isOpen })"
        />
        <span>
          <strong>{{ t('guestbook.admin.open') }}</strong>
          <small>{{ t('guestbook.admin.openHint') }}</small>
        </span>
      </label>
      <label class="settings-switch">
        <el-switch
          :model-value="store.event.isPaused"
          :disabled="saving"
          :aria-label="t('guestbook.admin.pause')"
          @change="save({ isPaused: !store.event.isPaused })"
        />
        <span>
          <strong>{{ t('guestbook.admin.pause') }}</strong>
          <small>{{ t('guestbook.admin.pauseHint') }}</small>
        </span>
      </label>
    </template>
  </section>
</template>

<style scoped>
.settings {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}

h2 {
  margin: 0;
  font-size: 1.1rem;
}

.settings-hint {
  margin: 0;
  color: var(--color-text-secondary);
}

.settings-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
}

.settings-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-weight: 700;
}

.settings-field:first-child {
  flex: 1;
  min-width: 220px;
}

.settings-save {
  min-height: 44px;
}

.settings-switch {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
}

.settings-switch span {
  display: flex;
  flex-direction: column;
}

.settings-switch small {
  color: var(--color-text-secondary);
}
</style>
