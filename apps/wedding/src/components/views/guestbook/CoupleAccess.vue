<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useToast } from '@shared/composables/useToast'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import { failureOf } from '@/stores/guestbookGuest'
import { isEmail } from '@/utilities/guestbook/text'
import ConfirmDialog from './ConfirmDialog.vue'
import NotesUnlockDialog from './NotesUnlockDialog.vue'

/** Whose email reads the secret notes, and changing it. */
const { t } = useI18n()
const router = useRouter()
const toast = useToast()
const store = useGuestbookAdminStore()

const event = computed(() => store.event!)
// a note that has arrived since the page was opened counts too
const hasHadNote = computed(
  () => event.value.hasHadSecretNote || store.messages.some((message) => message.hasPrivateText),
)
const canChange = computed(() => event.value.isCouple || !hasHadNote.value)

const editing = ref(false)
const email = ref('')
const invalid = ref(false)
const confirming = ref(false)
const unlocking = ref(false)
const saving = ref(false)

/** A couple who did not make the guestbook reach it by their email alone. */
const question = computed(() => {
  const typed = email.value.trim()
  const asked = t('guestbook.couple.confirm', { email: typed })
  const leaving =
    event.value.isCouple &&
    event.value.isCreator === false &&
    typed.toLowerCase() !== event.value.coupleEmail.toLowerCase()
  return leaving ? `${asked} ${t('guestbook.couple.confirmLeave')}` : asked
})

function edit() {
  // after the first note the couple prove themselves before changing it
  if (hasHadNote.value && !store.unlockedFor(event.value.id)) unlocking.value = true
  else editing.value = true
}

function unlocked() {
  unlocking.value = false
  editing.value = true
}

function cancel() {
  editing.value = false
  email.value = ''
  invalid.value = false
}

/** Read back before it is saved: a misspelt address could not be put right by whoever owns it. */
function review() {
  invalid.value = !isEmail(email.value)
  if (!invalid.value) confirming.value = true
}

async function save() {
  confirming.value = false
  if (saving.value) return
  saving.value = true
  try {
    await store.setCoupleEmail(email.value.trim())
    cancel()
    toast.success(t('guestbook.couple.saved'))
  } catch (error) {
    const { status, code } = failureOf(error)
    // no longer theirs to manage: the change was made, and took them out
    if (status === 404) await router.push('/')
    else if (code === 'notes_locked') unlocking.value = true
    else toast.error(t(`guestbook.couple.${status === 403 ? 'locked' : 'failed'}`))
  } finally {
    saving.value = false
  }
}

watch(() => event.value.id, cancel)
</script>

<template>
  <section class="bp-panel couple">
    <h2>{{ t('guestbook.couple.heading') }}</h2>
    <p>{{ t('guestbook.couple.reader', { email: event.coupleEmail }) }}</p>
    <p class="couple-more">{{ t(`guestbook.couple.${event.isCouple ? 'you' : 'other'}`) }}</p>

    <form v-if="editing" class="couple-form" novalidate @submit.prevent="review">
      <label class="couple-field">
        <span>{{ t('guestbook.couple.newEmail') }}</span>
        <el-input v-model="email" type="email" size="large" autocomplete="off" />
      </label>
      <p v-if="invalid" class="couple-error" role="alert">
        {{ t('guestbook.admin.coupleEmailNeeded') }}
      </p>
      <div class="couple-actions">
        <button type="submit" class="bp-btn bp-btn--primary retry" :disabled="saving">
          {{ t('common.save') }}
        </button>
        <button type="button" class="bp-btn retry" @click="cancel">
          {{ t('common.cancel') }}
        </button>
      </div>
    </form>
    <template v-else>
      <button type="button" class="bp-btn retry" :disabled="!canChange" @click="edit">
        {{ t('guestbook.couple.change') }}
      </button>
      <p v-if="!canChange" class="couple-more">{{ t('guestbook.couple.locked') }}</p>
    </template>

    <ConfirmDialog
      :open="confirming"
      :message="question"
      @confirm="save"
      @cancel="confirming = false"
    />
    <NotesUnlockDialog
      :open="unlocking"
      :event-id="event.id"
      :email="event.coupleEmail"
      @unlocked="unlocked"
      @close="unlocking = false"
    />
  </section>
</template>

<style scoped>
.couple {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 16px;
}

h2 {
  margin: 0;
  font-size: 1.1rem;
}

p {
  margin: 0;
  overflow-wrap: anywhere;
}

.couple-more {
  color: var(--color-text-secondary);
}

.couple-form,
.couple-field {
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: 100%;
  max-width: 360px;
}

.couple-field {
  gap: 4px;
  font-weight: 700;
}

.couple-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.couple-error {
  color: var(--color-danger);
}

.retry {
  min-height: 44px;
}
</style>
