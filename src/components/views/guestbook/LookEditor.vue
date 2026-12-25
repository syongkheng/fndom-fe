<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { AVATAR_PARTS, CLOTHES_PALETTE, HAIR_PALETTE, SKIN_PALETTE } from '@/constants/Guestbook'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { useGuestbookGuestStore } from '@/stores/guestbookGuest'
import { character, EVERYONE } from '@/utilities/guestbook/cast'
import AvatarSprite from './AvatarSprite.vue'
import GuestScene from './GuestScene.vue'
import SelfiePicker from './SelfiePicker.vue'

/** Every choice is a picture of the guest's own character wearing it. */
const props = defineProps<{ start: GuestbookAvatar; name?: string }>()
const emit = defineEmits<{ done: [avatar: GuestbookAvatar]; cancel: [] }>()
const { t } = useI18n()
const store = useGuestbookGuestStore()

type Changes = Partial<Record<keyof GuestbookAvatar, string>>
const dressed = (changes: Changes) => ({ ...avatar.value, ...changes }) as GuestbookAvatar
const avatar = ref<GuestbookAvatar>({ ...props.start })
const wear = (changes: Changes) => (avatar.value = dressed(changes))

/** What can be changed under each tab, with the colours it comes in. */
const TABS = {
  skin: null,
  hair: { key: 'hairColor', palette: HAIR_PALETTE },
  top: { key: 'topColor', palette: CLOTHES_PALETTE },
  bottom: { key: 'bottomColor', palette: CLOTHES_PALETTE },
  accessory: null,
} as const
type Tab = keyof typeof TABS
const tab = ref<Tab>('skin')
const colourName = (hex: string) => t(`guestbook.avatar.colours.c${hex.slice(1)}`)
const tiles = computed(() => {
  const part = tab.value
  const options =
    part === 'skin'
      ? SKIN_PALETTE.map((hex) => ({ changes: { skinColor: hex }, label: colourName(hex) }))
      : AVATAR_PARTS[part].map((name) => ({
          changes: { [part]: name },
          label: t(`guestbook.avatar.parts.${name}`),
        }))
  return options.map(({ changes, label }) => {
    const [key, value] = Object.entries(changes)[0] as [keyof GuestbookAvatar, string]
    return { changes, label, look: dressed(changes), chosen: avatar.value[key] === value }
  })
})
const swatches = computed(() => {
  const colours = TABS[tab.value]
  if (!colours) return []
  const part = t(`guestbook.avatar.${colours.key}`)
  return colours.palette.map((hex) => ({
    hex,
    label: t('guestbook.avatar.colourOption', { part, colour: colourName(hex) }),
    chosen: avatar.value[colours.key] === hex,
    changes: { [colours.key]: hex },
  }))
})
/** A dress goes over whatever is under it. */
const covered = computed(() => tab.value === 'bottom' && avatar.value.top === 'dress')

const surprise = () => {
  avatar.value = character(EVERYONE[Math.floor(Math.random() * EVERYONE.length)])
}

const saving = ref(false)
const failed = ref(false)
async function done() {
  if (saving.value) return
  saving.value = true
  failed.value = false
  try {
    // someone who has not joined yet is asked their name next
    if (store.phase === 'live') await store.updateAvatar(avatar.value)
    emit('done', avatar.value)
  } catch {
    failed.value = true
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <section class="step">
    <GuestScene class="look-now" :avatar="avatar" :name="name">
      <h2 tabindex="-1" data-focus>{{ t('guestbook.avatar.title') }}</h2>
    </GuestScene>

    <SelfiePicker @colors="wear">
      <button type="button" class="bp-btn" @click="surprise">
        {{ t('guestbook.avatar.shuffle') }}
      </button>
    </SelfiePicker>

    <div class="look-tabs">
      <button
        v-for="(_, name) in TABS"
        :key="name"
        type="button"
        class="bp-btn"
        :class="{ 'is-active': tab === name }"
        :aria-pressed="tab === name"
        @click="tab = name"
      >
        {{ t(`guestbook.avatar.${name}`) }}
      </button>
    </div>
    <p v-if="covered" class="step-note">{{ t('guestbook.avatar.covered') }}</p>
    <div class="look-tiles">
      <button
        v-for="tile in tiles"
        :key="tile.label"
        type="button"
        class="tile"
        :aria-pressed="tile.chosen"
        :disabled="covered"
        @click="wear(tile.changes)"
      >
        <AvatarSprite :avatar="tile.look" />
        {{ tile.label }}
      </button>
    </div>
    <div v-if="swatches.length && !covered" class="look-swatches">
      <button
        v-for="swatch in swatches"
        :key="swatch.hex"
        type="button"
        class="swatch"
        :style="{ background: swatch.hex }"
        :aria-pressed="swatch.chosen"
        :aria-label="swatch.label"
        @click="wear(swatch.changes)"
      />
    </div>

    <div class="step-bar">
      <p class="step-problem" role="alert">{{ failed ? t('guestbook.avatar.saveFailed') : '' }}</p>
      <div class="step-more">
        <button type="button" class="bp-btn" @click="emit('cancel')">
          {{ t('common.cancel') }}
        </button>
        <button type="button" class="bp-btn bp-btn--primary" @click="done">
          {{ t(saving ? 'guestbook.avatar.saving' : 'guestbook.avatar.done') }}
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
/* what each tap does stays in sight */
.look-now {
  position: sticky;
  top: 0;
  z-index: 1;
}

.look-tabs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(3.3rem, 1fr));
  gap: 4px;
}

.look-tabs .bp-btn {
  min-height: 48px;
  padding: 0;
  border-radius: var(--radius-sm);
  font-size: 0.9375rem;
}

.look-tiles {
  --u: 2;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(max(96px, 5.2rem), 1fr));
  gap: 8px;
}

.look-swatches {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(48px, 1fr));
  gap: 12px;
  justify-items: center;
}

.swatch {
  width: 48px;
  height: 48px;
  border: 2px solid var(--color-border);
  border-radius: 50%;
  cursor: pointer;
  touch-action: manipulation;
}

.swatch[aria-pressed='true'],
.swatch:focus-visible {
  outline: 4px solid var(--color-primary);
  outline-offset: 2px;
}
</style>
