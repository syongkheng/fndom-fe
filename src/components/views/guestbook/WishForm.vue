<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useToast } from '@/composables/useToast'
import { PRIVATE_TEXT_MAX_LENGTH, PUBLIC_TEXT_MAX_LENGTH, WISHES } from '@/constants/Guestbook'
import { useGuestbookGuestStore } from '@/stores/guestbookGuest'
import { isBlank, textLength } from '@/utilities/guestbook/text'
import GuestScene from './GuestScene.vue'
import PixelIcon from './PixelIcon.vue'

/** A wish is already chosen, so that one tap sends it; writing one is for those who want to. */
const emit = defineEmits<{ done: [] }>()
const { t } = useI18n()
const toast = useToast()
const store = useGuestbookGuestStore()

const ready = computed(() =>
  WISHES.map((icon) => ({ icon, text: t(`guestbook.wish.ready.${icon}`) })),
)
/** One they have not sent yet. */
const fresh = ready.value.find(({ text }) => !store.me?.messages.some((m) => m.publicText === text))
const choice = ref<(typeof WISHES)[number] | 'own'>(fresh?.icon ?? 'own')
const own = ref('')
const secret = ref('')
const hasSecret = ref(false)
const problem = ref<'empty' | 'long' | 'failed' | ''>('')
const sending = ref(false)
watch([choice, own, secret], () => (problem.value = ''))

type Field = { focus: () => void } | null
const ownField = ref<Field>(null)
const secretField = ref<Field>(null)
/** A tap on "write my own" goes straight on to writing it; the arrow keys may only be passing by. */
const tapping = ref(false)
watch(choice, (now) => now === 'own' && tapping.value && ownField.value?.focus(), { flush: 'post' })
/** What opens is under the bar at the bottom: up to where it can be seen while writing. */
const bringUp = ({ target }: FocusEvent) =>
  (target as HTMLElement).scrollIntoView({ block: 'center' })
async function writeSecret() {
  hasSecret.value = true
  await nextTick()
  secretField.value?.focus()
}

const wish = computed(() =>
  choice.value === 'own' ? own.value.trim() : t(`guestbook.wish.ready.${choice.value}`),
)
const onlySecret = computed(() => isBlank(wish.value) && !isBlank(secret.value))
/** Letters left, once there are not many. */
const left = (text: string, max: number) => {
  const n = max - textLength(text.trim())
  return n < max / 5 ? t('guestbook.wish.left', { n }) : ''
}
const shut = computed(() => {
  if (!store.me?.event.isOpen) return t('guestbook.wish.closed')
  return store.me.messagesRemaining > 0 ? '' : t('guestbook.wish.none')
})

async function send() {
  if (sending.value) return
  const note = secret.value.trim()
  const quietly = onlySecret.value
  if (isBlank(wish.value) && !quietly) return (problem.value = 'empty')
  const tooLong =
    textLength(wish.value) > PUBLIC_TEXT_MAX_LENGTH || textLength(note) > PRIVATE_TEXT_MAX_LENGTH
  if (tooLong) return (problem.value = 'long')
  sending.value = true
  try {
    await store.sendMessage(quietly ? '' : wish.value, note)
    // a wish is told by the character on the next screen
    if (quietly) toast.success(t('guestbook.wish.secretSent'))
    emit('done')
  } catch {
    problem.value = 'failed'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <form v-if="store.me" class="step" novalidate @submit.prevent="send">
    <GuestScene
      :avatar="store.me.guest.avatar"
      :name="store.me.guest.nickname"
      :room="ready.map(({ text }) => text)"
    >
      <p class="wish-preview">{{ wish || '…' }}</p>
    </GuestScene>

    <template v-if="shut">
      <p class="step-note" role="status" tabindex="-1" data-focus>{{ shut }}</p>
      <button type="button" class="bp-btn bp-btn--primary" @click="emit('done')">
        {{ t('guestbook.wish.back') }}
      </button>
    </template>

    <template v-else>
      <fieldset class="wishes" @pointerdown="tapping = true" @keydown="tapping = false">
        <legend class="step-ask">
          <h2 tabindex="-1" data-focus>{{ t('guestbook.wish.title') }}</h2>
        </legend>
        <label
          v-for="{ icon, text } in ready"
          :key="icon"
          class="wish"
          :class="{ 'is-chosen': choice === icon }"
        >
          <input v-model="choice" type="radio" name="wish" :value="icon" />
          <PixelIcon :name="icon" />
          <span>{{ text }}</span>
        </label>
        <label class="wish" :class="{ 'is-chosen': choice === 'own' }">
          <input v-model="choice" type="radio" name="wish" value="own" />
          <PixelIcon name="own" />
          <span>{{ t('guestbook.wish.own') }}</span>
        </label>
        <button type="button" class="wish" :aria-expanded="hasSecret" @click="writeSecret">
          <PixelIcon name="secret" />
          <span>{{ t('guestbook.wish.secret') }}</span>
        </button>
      </fieldset>

      <label v-if="choice === 'own'" class="wish-field">
        <span>{{ t('guestbook.wish.ownLabel') }}</span>
        <el-input ref="ownField" v-model="own" type="textarea" :rows="3" @focus="bringUp" />
        <small>{{ left(own, PUBLIC_TEXT_MAX_LENGTH) }}</small>
      </label>
      <label v-if="hasSecret" class="wish-field">
        <span>{{ t('guestbook.wish.secret') }}</span>
        <small>{{ t('guestbook.wish.secretHint') }}</small>
        <el-input ref="secretField" v-model="secret" type="textarea" :rows="3" @focus="bringUp" />
        <small>{{ left(secret, PRIVATE_TEXT_MAX_LENGTH) }}</small>
      </label>

      <div class="step-bar">
        <p class="step-problem" role="alert">
          {{ problem && t(`guestbook.wish.${problem}`) }}
        </p>
        <div class="wish-end">
          <button type="button" class="bp-btn" @click="emit('done')">
            {{ t('guestbook.wish.later') }}
          </button>
          <button type="submit" class="bp-btn bp-btn--primary" :disabled="sending">
            {{ t(onlySecret ? 'guestbook.wish.sendSecret' : 'guestbook.wish.send') }}
          </button>
        </div>
      </div>
    </template>
  </form>
</template>

<style scoped>
.wish-preview {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 4;
}

.wishes {
  display: grid;
  /* two across, or one below the other in large text */
  grid-template-columns: repeat(auto-fit, minmax(min(100%, max(34%, 7.5em)), 1fr));
  gap: 8px;
  min-width: 0;
  margin: 0;
  padding: 0;
  border: 0;
}

.wishes legend {
  width: 100%;
  margin-bottom: 8px;
  padding: 0;
}

.wish {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  min-height: 60px;
  padding: 4px 8px;
  border: 2px solid var(--color-border);
  border-radius: var(--radius);
  background: var(--color-background-soft);
  color: inherit;
  font: 700 1.0625rem/1.2 var(--font-sans);
  text-align: left;
  overflow-wrap: anywhere;
  cursor: pointer;
  touch-action: manipulation;
}

.wish.is-chosen {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.wish:focus-visible,
.wish:has(:focus-visible) {
  outline: 3px solid var(--color-primary);
  outline-offset: 2px;
}

.wish input {
  position: absolute;
  opacity: 0;
}

.wish-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-weight: 700;
}

.wish-field small {
  font-size: 1rem;
  font-weight: 400;
  color: var(--color-text-secondary);
}

.wish-end {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
}

/* a row to itself in large text */
.wish-end .bp-btn--primary {
  flex: 1 1 9.5em;
}

@media (max-width: 359px), (max-height: 640px) {
  .wish {
    min-height: 52px;
    padding: 4px;
    font-size: 1rem;
  }

  .wish svg {
    width: 28px;
    height: 28px;
  }
}
</style>
