<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { characters } from '@/utilities/guestbook/cast'
import AvatarSprite from './AvatarSprite.vue'
import GuestScene from './GuestScene.vue'

/** The first screen: people of every age, and whoever is most like the guest is one tap away. */
const cast = defineModel<GuestbookAvatar[]>({ required: true })
const emit = defineEmits<{ pick: [avatar: GuestbookAvatar]; own: [] }>()
const { t } = useI18n()

/** For anyone who cannot see the picture: "Bun, Grey, Dress, Purple, Glasses". */
const describe = ({ hair, hairColor, top, topColor, accessory }: GuestbookAvatar) => {
  const colour = (hex: string) => t(`guestbook.avatar.colours.c${hex.slice(1)}`)
  const part = (name: string) => t(`guestbook.avatar.parts.${name}`)
  const words = [part(hair), colour(hairColor), part(top), colour(topColor)]
  if (accessory !== 'none') words.push(part(accessory))
  return words.join(', ')
}
</script>

<template>
  <section class="step">
    <GuestScene />
    <div class="step-ask">
      <h2 tabindex="-1" data-focus>{{ t('guestbook.who.title') }}</h2>
      <p>{{ t('guestbook.who.hint') }}</p>
    </div>
    <div class="cast">
      <button
        v-for="(avatar, i) in cast"
        :key="i"
        type="button"
        class="tile"
        :aria-label="describe(avatar)"
        @click="emit('pick', avatar)"
      >
        <AvatarSprite :avatar="avatar" />
      </button>
    </div>
    <div class="step-more">
      <button type="button" class="bp-btn" @click="cast = characters()">
        {{ t('guestbook.who.others') }}
      </button>
      <button type="button" class="bp-btn" @click="emit('own')">
        {{ t('guestbook.who.own') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.cast {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 8px;
}
</style>
