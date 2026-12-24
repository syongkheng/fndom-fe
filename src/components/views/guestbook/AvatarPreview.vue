<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { randomAvatar } from '@/utilities/guestbook/avatar'
import AvatarSprite from './AvatarSprite.vue'

const avatar = defineModel<GuestbookAvatar>({ required: true })
const { t } = useI18n()
</script>

<template>
  <div class="preview">
    <AvatarSprite :avatar="avatar" :scale="5" />
    <button type="button" class="bp-btn preview-shuffle" @click="avatar = randomAvatar()">
      {{ t('guestbook.avatar.shuffle') }}
    </button>
  </div>
</template>

<style scoped>
.preview {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 24px;
  padding: 12px;
  border-radius: var(--radius);
  background: var(--color-background-mute);
}

.preview-shuffle {
  min-height: 44px;
}
</style>
