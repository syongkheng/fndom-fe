<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '@/composables/useToast'
import { NICKNAME_MAX_LENGTH } from '@/constants/Guestbook'
import type { GuestbookPublicEvent } from '@/interfaces/Guestbook.model'
import { failureOf, useGuestbookGuestStore } from '@/stores/guestbookGuest'
import { randomAvatar } from '@/utilities/guestbook/avatar'
import { parseTableParam } from '@/utilities/guestbook/links'
import { ENTRANCE_TABLE_NO, seatLabel } from '@/utilities/guestbook/seat'
import { isBlank, textLength } from '@/utilities/guestbook/text'
import AvatarBuilder from './AvatarBuilder.vue'
import AvatarPreview from './AvatarPreview.vue'
import Collapsible from './Collapsible.vue'

const props = defineProps<{ info: GuestbookPublicEvent; tableParam: unknown }>()
const { t } = useI18n()
const toast = useToast()
const store = useGuestbookGuestStore()

// only the QR says which table; without one (or when it is full) the guest starts at the entrance
const scanned = parseTableParam(props.tableParam, props.info.tableCount)
const table = scanned && !props.info.fullTables.includes(scanned) ? scanned : ENTRANCE_TABLE_NO

const nickname = ref('')
const avatar = ref(randomAvatar())
const sending = ref(false)

const nameTooLong = computed(() => textLength(nickname.value.trim()) > NICKNAME_MAX_LENGTH)
const canJoin = computed(() => !isBlank(nickname.value) && !nameTooLong.value)

async function submit() {
  if (!canJoin.value || sending.value) return
  sending.value = true
  try {
    await store.join(nickname.value.trim(), table, avatar.value)
  } catch (error) {
    const { code, typeOfError } = failureOf(error)
    const full = typeOfError === 'limit' && code === 'invalid_request_guests'
    const message = full ? 'guestbook.join.full' : 'guestbook.join.failed'
    toast.error(t(message))
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <form class="join" @submit.prevent="submit">
    <p class="join-notice">{{ t('guestbook.join.notice') }}</p>
    <router-link
      class="hyperlink join-privacy"
      to="/guestbook/privacy"
      target="_blank"
      rel="noopener noreferrer"
    >
      {{ t('footer.links.privacy') }}
    </router-link>

    <AvatarPreview v-model="avatar" />

    <label class="join-field">
      <span>{{ t('guestbook.join.nickname') }}</span>
      <el-input v-model="nickname" size="large" autocomplete="off" />
      <small :class="{ 'is-over': nameTooLong }">
        {{ textLength(nickname.trim()) }}/{{ NICKNAME_MAX_LENGTH }}
      </small>
    </label>

    <p class="bp-label">{{ seatLabel(t, table, info.tableCount) }}</p>

    <button
      type="submit"
      class="bp-btn bp-btn--primary join-submit"
      :disabled="!canJoin || sending"
      :aria-describedby="canJoin ? undefined : 'join-why'"
    >
      {{ t('guestbook.join.submit') }}
    </button>
    <p v-if="!canJoin" id="join-why" class="join-why">
      {{ t(nameTooLong ? 'guestbook.join.shorten' : 'guestbook.join.needName') }}
    </p>

    <Collapsible :title="t('guestbook.avatar.edit')">
      <AvatarBuilder v-model="avatar" />
    </Collapsible>
  </form>
</template>

<style scoped>
.join {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.join-notice {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.join-privacy {
  display: inline-flex;
  align-items: center;
  align-self: flex-start;
  min-height: 44px;
  margin-top: -12px;
  font-size: 0.85rem;
}

.join-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-weight: 700;
}

.join-field small {
  align-self: flex-end;
  font-weight: 400;
  color: var(--color-text-secondary);
}

.join-field small.is-over {
  color: var(--color-danger);
}

.join-why {
  margin: -8px 0 0;
  text-align: center;
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

/* small phones: tighten up so Join stays on the first screen */
@media (max-height: 600px) {
  .join {
    gap: 8px;
  }

  .join :deep(.preview) {
    padding: 4px;
  }

  .join :deep(.avatar-sprite) {
    width: 56px;
    height: 84px;
  }
}

.join :deep(.el-input__wrapper) {
  min-height: 44px;
}

.join-submit {
  min-height: 48px;
  font-size: 1rem;
}
</style>
