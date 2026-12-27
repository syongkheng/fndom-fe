<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '@shared/composables/useToast'
import { MAX_EXTRAS } from '@/constants/Guestbook'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'

const { t } = useI18n()
const toast = useToast()
const store = useGuestbookAdminStore()

const wanted = ref(0)
const saving = ref(false)

watch(
  () => store.event?.extraCount,
  (saved) => {
    if (saved !== undefined) wanted.value = saved
  },
  { immediate: true },
)

async function submit() {
  saving.value = true
  try {
    await store.setExtras(wanted.value)
    toast.success(t('guestbook.admin.saved'))
  } catch {
    toast.error(t('guestbook.admin.saveFailed'))
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <!-- a server without extras says nothing about them -->
  <section v-if="store.event?.extraCount !== undefined" class="bp-panel extras">
    <h2>{{ t('guestbook.extras.heading') }}</h2>
    <p>{{ t('guestbook.extras.hint') }}</p>
    <p class="extras-note">{{ t('guestbook.extras.notCounted') }}</p>
    <form class="extras-form" @submit.prevent="submit">
      <label class="extras-field">
        <span>{{ t('guestbook.extras.count') }}</span>
        <el-input-number
          v-model="wanted"
          size="large"
          :min="0"
          :max="MAX_EXTRAS"
          :precision="0"
          :value-on-clear="store.event.extraCount"
        />
      </label>
      <button type="submit" class="bp-btn bp-btn--primary extras-update" :disabled="saving">
        {{ t('guestbook.extras.update') }}
      </button>
    </form>
  </section>
</template>

<style scoped>
.extras {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
}

h2 {
  margin: 0;
  font-size: 1.1rem;
}

p {
  margin: 0;
}

.extras-note {
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.extras-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 12px;
  margin-top: 8px;
}

.extras-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-weight: 700;
}

.extras-update {
  min-height: 44px;
}
</style>
