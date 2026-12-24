<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '@/composables/useToast'
import { MOMENTS } from '@/constants/Guestbook'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import type { GuestbookCue } from '@/interfaces/Guestbook.model'

const { t } = useI18n()
const toast = useToast()
const store = useGuestbookAdminStore()
const sending = ref(false)

const CUES: GuestbookCue[] = [...MOMENTS, 'lights', 'stop']

async function play(cue: GuestbookCue) {
  sending.value = true
  try {
    const screens = await store.playMoment(cue)
    if (screens) toast.success(t('guestbook.moments.sent', { n: screens }, screens))
    else toast.warning(t('guestbook.moments.noScreen'))
  } catch {
    toast.error(t('guestbook.moments.failed'))
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <section v-if="store.event" class="bp-panel moments">
    <h2>{{ t('guestbook.moments.heading') }}</h2>
    <p>{{ t('guestbook.moments.hint') }}</p>
    <div class="moments-grid">
      <button
        v-for="cue in CUES"
        :key="cue"
        type="button"
        class="bp-btn moments-cue"
        :disabled="sending"
        @click="play(cue)"
      >
        {{ t(`guestbook.moments.name.${cue}`) }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.moments {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px;
}

.moments h2 {
  margin: 0;
  font-size: 1.1rem;
}

.moments p {
  margin: 0;
  color: var(--color-text-secondary);
}

.moments-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 8px;
  margin-top: 8px;
}

.moments-cue {
  min-height: 44px;
}
</style>
