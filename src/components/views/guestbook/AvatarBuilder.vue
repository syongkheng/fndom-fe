<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { AVATAR_PARTS, CLOTHES_PALETTE, HAIR_PALETTE, SKIN_PALETTE } from '@/constants/Guestbook'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { randomAvatar } from '@/utilities/guestbook/avatar'
import AvatarSprite from './AvatarSprite.vue'
import SelfiePicker from './SelfiePicker.vue'

const avatar = defineModel<GuestbookAvatar>({ required: true })
const { t } = useI18n()

const PART_ROWS = ['hair', 'top', 'bottom', 'accessory'] as const
const COLOUR_ROWS = [
  { key: 'skinColor', palette: SKIN_PALETTE },
  { key: 'hairColor', palette: HAIR_PALETTE },
  { key: 'topColor', palette: CLOTHES_PALETTE },
  { key: 'bottomColor', palette: CLOTHES_PALETTE },
] as const

const set = (changes: Partial<Record<keyof GuestbookAvatar, string>>) => {
  avatar.value = { ...avatar.value, ...changes } as GuestbookAvatar
}
</script>

<template>
  <div class="builder">
    <div class="builder-preview">
      <AvatarSprite :avatar="avatar" :scale="6" />
      <button type="button" class="bp-btn builder-shuffle" @click="avatar = randomAvatar()">
        {{ t('guestbook.avatar.shuffle') }}
      </button>
    </div>
    <SelfiePicker @colors="set" />

    <fieldset v-for="part in PART_ROWS" :key="part" class="builder-row">
      <legend>{{ t(`guestbook.avatar.${part}`) }}</legend>
      <div class="builder-options">
        <button
          v-for="option in AVATAR_PARTS[part]"
          :key="option"
          type="button"
          class="bp-btn builder-chip"
          :class="{ 'is-active': avatar[part] === option }"
          :aria-pressed="avatar[part] === option"
          @click="set({ [part]: option })"
        >
          {{ t(`guestbook.avatar.parts.${option}`) }}
        </button>
      </div>
    </fieldset>

    <fieldset v-for="row in COLOUR_ROWS" :key="row.key" class="builder-row">
      <legend>{{ t(`guestbook.avatar.${row.key}`) }}</legend>
      <div class="builder-options">
        <button
          v-for="(colour, i) in row.palette"
          :key="colour"
          type="button"
          class="builder-swatch"
          :class="{ 'is-active': avatar[row.key] === colour }"
          :style="{ background: colour }"
          :aria-pressed="avatar[row.key] === colour"
          :aria-label="
            t('guestbook.avatar.colourOption', {
              part: t(`guestbook.avatar.${row.key}`),
              n: i + 1,
            })
          "
          @click="set({ [row.key]: colour })"
        />
      </div>
    </fieldset>
  </div>
</template>

<style scoped>
.builder {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.builder-preview {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 12px;
  border-radius: var(--radius);
  background: var(--color-background-mute);
}

.builder-shuffle,
.builder-chip {
  min-height: 44px;
}

.builder-row {
  border: 0;
  margin: 0;
  padding: 0;
  min-width: 0;
}

.builder-row legend {
  margin-bottom: 8px;
  padding: 0;
  font-weight: 700;
  font-size: 0.85rem;
}

.builder-options {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.builder-swatch {
  width: 44px;
  height: 44px;
  border-radius: 50%;
  border: 1px solid var(--color-border);
  cursor: pointer;
}

.builder-swatch.is-active {
  outline: 3px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
