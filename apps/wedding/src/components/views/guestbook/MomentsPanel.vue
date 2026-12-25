<script setup lang="ts">
import { ref } from 'vue'
import { isAxiosError } from 'axios'
import { useI18n } from 'vue-i18n'
import { useToast } from '@shared/composables/useToast'
import { MOMENTS } from '@/constants/Guestbook'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import type { GuestbookCue } from '@/interfaces/Guestbook.model'

const { t } = useI18n()
const toast = useToast()
const store = useGuestbookAdminStore()
/** Requests not yet answered. */
const pending = ref(0)

const CUES: GuestbookCue[] = [...MOMENTS, 'lights', 'stop']

/** Stop always goes; anything else waits, or a second press would switch the lights straight back. */
const waiting = (cue: GuestbookCue) => pending.value > 0 && cue !== 'stop'

/** An expired sign-in says so itself and asks for a new one, so nothing is added to that. */
const signedOut = (error: unknown) =>
  isAxiosError(error) &&
  error.response?.status === 401 &&
  error.response.data?.status === 'token_invalid'

async function play(cue: GuestbookCue) {
  if (waiting(cue)) return
  pending.value++
  try {
    const screens = await store.playMoment(cue)
    if (screens) toast.success(t('guestbook.moments.sent', { n: screens }, screens))
    else toast.warning(t('guestbook.moments.noScreen'))
  } catch (error) {
    if (!signedOut(error)) toast.error(t('guestbook.moments.failed'))
  } finally {
    pending.value--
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
        :aria-disabled="waiting(cue)"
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

/* still focusable, so a keyboard user is not thrown back to the top of the page */
.moments-cue[aria-disabled='true'] {
  opacity: 0.6;
  cursor: progress;
}
</style>
