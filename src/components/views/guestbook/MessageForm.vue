<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '@/composables/useToast'
import { PRIVATE_TEXT_MAX_LENGTH, PUBLIC_TEXT_MAX_LENGTH } from '@/constants/Guestbook'
import { useGuestbookGuestStore } from '@/stores/guestbookGuest'
import { isBlank, textLength } from '@/utilities/guestbook/text'

const { t } = useI18n()
const toast = useToast()
const store = useGuestbookGuestStore()

const publicText = ref('')
const privateText = ref('')
const sending = ref(false)
const sent = ref(false)
// writing the next one takes the confirmation away
watch([publicText, privateText], ([pub, priv]) => {
  if (pub || priv) sent.value = false
})

const remaining = computed(() => store.me?.messagesRemaining ?? 0)
const isOpen = computed(() => !!store.me?.event.isOpen)
const publicOver = computed(() => textLength(publicText.value.trim()) > PUBLIC_TEXT_MAX_LENGTH)
const privateOver = computed(() => textLength(privateText.value.trim()) > PRIVATE_TEXT_MAX_LENGTH)
const canSend = computed(
  () =>
    isOpen.value &&
    remaining.value > 0 &&
    !publicOver.value &&
    !privateOver.value &&
    !(isBlank(publicText.value) && isBlank(privateText.value)),
)

async function send() {
  if (!canSend.value || sending.value) return
  sending.value = true
  try {
    await store.sendMessage(publicText.value.trim(), privateText.value.trim())
    publicText.value = ''
    privateText.value = ''
    sent.value = true
  } catch {
    toast.error(t('guestbook.message.failed'))
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <form class="message" @submit.prevent="send">
    <p v-if="!isOpen" class="message-note" role="status">{{ t('guestbook.message.closed') }}</p>
    <p v-else-if="remaining <= 0" class="message-note" role="status">
      {{ t('guestbook.message.none') }}
    </p>
    <template v-else>
      <label class="message-field">
        <span>{{ t('guestbook.message.publicLabel') }}</span>
        <el-input v-model="publicText" type="textarea" :rows="3" />
        <small :class="{ 'is-over': publicOver }">
          {{ textLength(publicText.trim()) }}/{{ PUBLIC_TEXT_MAX_LENGTH }}
        </small>
      </label>
      <label class="message-field">
        <span>{{ t('guestbook.message.privateLabel') }}</span>
        <el-input v-model="privateText" type="textarea" :rows="4" />
        <small :class="{ 'is-over': privateOver }">
          {{ textLength(privateText.trim()) }}/{{ PRIVATE_TEXT_MAX_LENGTH }}
        </small>
      </label>
      <p class="message-note">{{ t('guestbook.message.remaining', { n: remaining }) }}</p>
    </template>

    <div class="message-actions">
      <button
        v-if="isOpen && remaining > 0"
        type="submit"
        class="bp-btn bp-btn--primary message-send"
        :disabled="!canSend || sending"
      >
        {{ t('guestbook.message.send') }}
      </button>
      <p class="message-confirm" role="status">{{ sent ? t('guestbook.message.sent') : '' }}</p>
    </div>

    <ul v-if="store.me?.messages.length" class="message-sent">
      <li v-for="m in store.me.messages" :key="m.id" class="bp-panel">
        <span v-if="m.publicText">{{ m.publicText }}</span>
        <small v-if="m.hasPrivateText">{{ t('guestbook.message.hasPrivate') }}</small>
      </li>
    </ul>
  </form>
</template>

<style scoped>
.message {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.message-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-weight: 700;
}

.message-field small {
  align-self: flex-end;
  font-weight: 400;
  color: var(--color-text-secondary);
}

.message-field small.is-over {
  color: var(--color-danger);
}

.message-note {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.message-actions {
  display: flex;
  align-items: center;
  gap: 12px;
}

.message-confirm {
  margin: 0;
  font-weight: 700;
  color: var(--color-success);
}

.message-send {
  flex: 1;
  min-height: 48px;
  font-size: 1rem;
}

.message-sent {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.message-sent li {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 12px 16px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.message-sent small {
  color: var(--color-text-secondary);
}
</style>
