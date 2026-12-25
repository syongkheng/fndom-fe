<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PRIVATE_TEXT_MAX_LENGTH, PUBLIC_TEXT_MAX_LENGTH, WISHES } from '@/constants/Guestbook'
import { useGuestbookGuestStore } from '@/stores/guestbookGuest'
import { isBlank, textLength } from '@/utilities/guestbook/text'
import GuestScene from './GuestScene.vue'
import PixelIcon from './PixelIcon.vue'

/**
 * One card is chosen, and that is what is sent. It is a wish to begin with, so that one tap sends it;
 * writing something is for those who want to.
 */
const emit = defineEmits<{ done: [wasSecret: boolean] }>()
/** What they have written so far, which outlives this screen. */
const own = defineModel<string>('own', { required: true })
const secret = defineModel<string>('secret', { required: true })
const { t } = useI18n()
const store = useGuestbookGuestStore()

const ready = computed(() =>
  WISHES.map((icon) => ({ icon, text: t(`guestbook.wish.ready.${icon}`) })),
)
const cards = computed(() => [
  ...ready.value,
  { icon: 'own' as const, text: t('guestbook.wish.own') },
  { icon: 'secret' as const, text: t('guestbook.wish.secret') },
])
type Choice = (typeof WISHES)[number] | 'own' | 'secret'

/** Whatever they had begun to write, or else a wish they have not sent yet. */
function firstChoice(): Choice {
  if (!isBlank(own.value)) return 'own'
  if (!isBlank(secret.value)) return 'secret'
  const sent = store.me?.messages.map((m) => m.publicText)
  return ready.value.find(({ text }) => !sent?.includes(text))?.icon ?? 'own'
}
const choice = ref<Choice>(firstChoice())
const isSecret = computed(() => choice.value === 'secret')
const isWriting = computed(() => isSecret.value || choice.value === 'own')
const draft = computed({
  get: () => (isSecret.value ? secret : own).value,
  set: (text) => ((isSecret.value ? secret : own).value = text),
})
const words = computed(() =>
  (ready.value.find(({ icon }) => icon === choice.value)?.text ?? draft.value).trim(),
)

const problem = ref<'empty' | 'long' | 'failed' | ''>('')
const sending = ref(false)
watch([choice, own, secret], () => (problem.value = ''))

const field = ref<{ focus: () => void } | null>(null)
/** A tap goes straight on to writing; the arrow keys may only be passing by. */
const tapping = ref(false)
watch(choice, () => tapping.value && field.value?.focus(), { flush: 'post' })
/** What opens is under the bar at the bottom: up to where it can be seen while writing. */
const bringUp = ({ target }: FocusEvent) =>
  (target as HTMLElement).scrollIntoView({ block: 'center' })

const most = computed(() => (isSecret.value ? PRIVATE_TEXT_MAX_LENGTH : PUBLIC_TEXT_MAX_LENGTH))
const left = computed(() => most.value - textLength(words.value))
/** Said once there are not many letters left, and once there are too many. */
const count = computed(() => {
  const n = Math.abs(left.value)
  if (left.value < 0) return t('guestbook.wish.over', { n }, n)
  return n < most.value / 5 ? t('guestbook.wish.left', { n }) : ''
})
const shut = computed(() => {
  if (!store.me?.event.isOpen) return t('guestbook.wish.closed')
  return store.me.messagesRemaining > 0 ? '' : t('guestbook.wish.none')
})

async function send() {
  if (sending.value) return
  if (isBlank(words.value) || left.value < 0) {
    problem.value = left.value < 0 ? 'long' : 'empty'
    return field.value?.focus()
  }
  const written = isWriting.value && (isSecret.value ? secret : own)
  const wasSecret = isSecret.value
  sending.value = true
  try {
    // not sent if it turns out that they have been removed, and are starting over
    if (!(await store.sendMessage(words.value, wasSecret))) return
    if (written) written.value = ''
    // on the next screen the character says what became of it
    emit('done', wasSecret)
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
      :room="[...ready.map(({ text }) => text), t('guestbook.wish.hush')]"
    >
      <p class="wish-preview">{{ isSecret ? t('guestbook.wish.hush') : words || '…' }}</p>
    </GuestScene>

    <template v-if="shut">
      <p class="step-note" role="status" tabindex="-1" data-focus>{{ shut }}</p>
      <button type="button" class="bp-btn bp-btn--primary" @click="emit('done', false)">
        {{ t('guestbook.wish.back') }}
      </button>
    </template>

    <template v-else>
      <fieldset class="wishes" @pointerdown="tapping = true" @keydown="tapping = false">
        <legend class="step-ask">
          <h2 tabindex="-1" data-focus>{{ t('guestbook.wish.title') }}</h2>
        </legend>
        <label
          v-for="{ icon, text } in cards"
          :key="icon"
          class="wish"
          :class="{ 'is-chosen': choice === icon }"
        >
          <input v-model="choice" type="radio" name="wish" :value="icon" />
          <PixelIcon :name="icon" />
          <span>{{ text }}</span>
        </label>
      </fieldset>

      <label v-if="isWriting" class="wish-field">
        <span class="wish-label">
          {{ t(isSecret ? 'guestbook.wish.secretLabel' : 'guestbook.wish.ownLabel') }}
          <small :class="{ 'is-over': left < 0 }">{{ count }}</small>
        </span>
        <el-input ref="field" v-model="draft" type="textarea" :rows="3" @focus="bringUp" />
      </label>

      <div class="step-bar">
        <p class="step-problem" role="alert">
          {{ problem && t(`guestbook.wish.${problem}`) }}
        </p>
        <div class="wish-end">
          <button type="button" class="bp-btn" @click="emit('done', false)">
            {{ t('guestbook.wish.later') }}
          </button>
          <button type="submit" class="bp-btn bp-btn--primary">
            {{ t(`guestbook.wish.${sending ? 'sending' : isSecret ? 'sendSecret' : 'send'}`) }}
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

/* with how many letters are left beside it, where neither the keyboard nor the bar can hide that */
.wish-label {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 0 12px;
}

.wish-label small {
  font-size: 1rem;
  font-weight: 400;
  color: var(--color-text-secondary);
}

.wish-label .is-over {
  font-weight: 700;
  color: var(--color-danger);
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
