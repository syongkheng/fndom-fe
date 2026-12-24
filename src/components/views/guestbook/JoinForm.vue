<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '@/composables/useToast'
import { NICKNAME_MAX_LENGTH } from '@/constants/Guestbook'
import type { GuestbookPublicEvent } from '@/interfaces/Guestbook.model'
import { failureOf, useGuestbookGuestStore } from '@/stores/guestbookGuest'
import { randomAvatar } from '@/utilities/guestbook/avatar'
import { parseTableParam } from '@/utilities/guestbook/links'
import { isBlank, textLength } from '@/utilities/guestbook/text'
import AvatarBuilder from './AvatarBuilder.vue'

const props = defineProps<{ info: GuestbookPublicEvent; tableParam: unknown }>()
const { t } = useI18n()
const toast = useToast()
const store = useGuestbookGuestStore()

const scanned = parseTableParam(props.tableParam, props.info.tableCount)
const isFull = (n: number) => props.info.fullTables.includes(n)

const nickname = ref('')
const table = ref<number | undefined>(scanned && !isFull(scanned) ? scanned : undefined)
const avatar = ref(randomAvatar())
const sending = ref(false)

// the table from the QR stays fixed unless it cannot be used
const pickTable = computed(() => !scanned || isFull(scanned))
const nameTooLong = computed(() => textLength(nickname.value.trim()) > NICKNAME_MAX_LENGTH)
const canJoin = computed(
  () => !isBlank(nickname.value) && !nameTooLong.value && !!table.value && !isFull(table.value),
)

async function submit() {
  if (!canJoin.value || sending.value) return
  sending.value = true
  try {
    await store.join(nickname.value.trim(), table.value!, avatar.value)
  } catch (error) {
    // two different limits: this table, or the whole guestbook
    const { code, typeOfError } = failureOf(error)
    let message = 'guestbook.join.failed'
    if (typeOfError === 'limit' && code === 'invalid_request_tableNo') {
      table.value = undefined
      message = 'guestbook.join.tableFull'
    } else if (typeOfError === 'limit' && code === 'invalid_request_guests') {
      message = 'guestbook.join.full'
    }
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

    <label class="join-field">
      <span>{{ t('guestbook.join.nickname') }}</span>
      <el-input v-model="nickname" size="large" autocomplete="off" />
      <small :class="{ 'is-over': nameTooLong }">
        {{ textLength(nickname.trim()) }}/{{ NICKNAME_MAX_LENGTH }}
      </small>
    </label>

    <div v-if="pickTable" class="join-field">
      <span>{{ t('guestbook.join.table') }}</span>
      <p v-if="scanned" class="join-warning" role="alert">{{ t('guestbook.join.tableFull') }}</p>
      <el-select
        v-model="table"
        size="large"
        :placeholder="t('guestbook.join.chooseTable')"
        :aria-label="t('guestbook.join.table')"
      >
        <el-option
          v-for="n in info.tableCount"
          :key="n"
          :value="n"
          :label="t(isFull(n) ? 'guestbook.tableIsFull' : 'guestbook.table', { n })"
          :disabled="isFull(n)"
        />
      </el-select>
    </div>
    <p v-else class="bp-label">{{ t('guestbook.table', { n: table }) }}</p>

    <h2 class="join-heading">{{ t('guestbook.avatar.title') }}</h2>
    <AvatarBuilder v-model="avatar" />

    <button
      type="submit"
      class="bp-btn bp-btn--primary join-submit"
      :disabled="!canJoin || sending"
    >
      {{ t('guestbook.join.submit') }}
    </button>
  </form>
</template>

<style scoped>
.join {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.join-notice,
.join-warning {
  margin: 0;
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.join-warning {
  color: var(--color-danger);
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

.join-heading {
  margin: 8px 0 0;
  font-size: 1.1rem;
}

.join :deep(.el-input__wrapper),
.join :deep(.el-select__wrapper) {
  min-height: 44px;
}

.join-submit {
  min-height: 48px;
  font-size: 1rem;
}
</style>
