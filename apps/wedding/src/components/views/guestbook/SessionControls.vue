<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '@shared/composables/useToast'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'

const { t } = useI18n()
const toast = useToast()
const store = useGuestbookAdminStore()
const saving = ref(false)

const SWITCHES = [
  { key: 'isOpen', label: 'guestbook.admin.open', hint: 'guestbook.admin.openHint' },
  { key: 'isPaused', label: 'guestbook.admin.pause', hint: 'guestbook.admin.pauseHint' },
] as const

async function toggle(key: 'isOpen' | 'isPaused') {
  saving.value = true
  try {
    await store.save({ [key]: !store.event![key] })
    toast.success(t('guestbook.admin.saved'))
  } catch {
    toast.error(t('guestbook.admin.saveFailed'))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section v-if="store.event" class="bp-panel controls">
    <label v-for="item in SWITCHES" :key="item.key" class="controls-switch">
      <el-switch
        :model-value="store.event[item.key]"
        :disabled="saving"
        :aria-label="t(item.label)"
        @change="toggle(item.key)"
      />
      <span>
        <strong>{{ t(item.label) }}</strong>
        <small>{{ t(item.hint) }}</small>
      </span>
    </label>
  </section>
</template>

<style scoped>
.controls {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}

.controls-switch {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
}

.controls-switch span {
  display: flex;
  flex-direction: column;
}

.controls-switch small {
  color: var(--color-text-secondary);
}
</style>
