<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { PRIVATE_TEXT_MAX_LENGTH, PUBLIC_TEXT_MAX_LENGTH } from '@/constants/Guestbook'
import { useGuestControls } from '@/stores/guestControls'
import { isBlank, textLength } from '@/utilities/guestbook/text'
import { isTemplate, wishCards, type ReadyWords } from '@/utilities/guestbook/wishes'
import GuestScene from './GuestScene.vue'
import PixelIcon from './PixelIcon.vue'

/** More letters than this can take three lines on a narrow phone. */
const LONG_CARD = 16
/** And a word longer than this can be broken in two on one. */
const LONG_WORD = 11
/** A screen reader reads what arrives in a live region, not what one arrives with. */
const ANNOUNCE_MS = 500

/**
 * One card is chosen, and that is what is sent. It is a message to begin with, so that one tap sends it;
 * writing something is for those who want to. `noteOnly` asks for nothing but a secret note to the
 * couple, as soon as a guest has joined.
 */
const props = defineProps<{ noteOnly?: boolean }>()
const emit = defineEmits<{ done: [] }>()
const { t, locale } = useI18n()
const store = useGuestControls()

const readyWords: ReadyWords = (id, language) =>
  t(`guestbook.wish.ready.${id}`, {}, { locale: language })
const ready = computed(() =>
  wishCards(store.me?.event.wishes, locale.value === 'zh' ? 'zh' : 'en', readyWords),
)
/** The owner's own words can be longer than the ready-made ones, so all the cards are set smaller. */
const long = computed(() =>
  ready.value.some(
    ({ id, text }) =>
      !isTemplate(id) &&
      (textLength(text) > LONG_CARD ||
        text.split(/\s+/).some((word) => textLength(word) > LONG_WORD)),
  ),
)
/** What may still be sent. An older server counts both kinds together. */
const allowed = computed(() => {
  const screen = store.me?.messagesRemaining ?? 0
  return { screen, secret: store.me?.secretNotesRemaining ?? screen }
})
/**
 * Only the note to the couple: as a guest is asked on joining, or once the screen has had all their
 * messages, and then without a screenful of cards that cannot be picked above the box.
 */
const noteAlone = computed(
  () => props.noteOnly || (allowed.value.screen <= 0 && allowed.value.secret > 0),
)
const cards = computed(() => {
  const noScreen = allowed.value.screen <= 0
  const noSecret = allowed.value.secret <= 0
  return [
    ...ready.value.map((card) => ({ ...card, off: noScreen })),
    { id: 'own', icon: 'own' as const, text: t('guestbook.wish.own'), off: noScreen },
    {
      id: 'secret',
      icon: 'secret' as const,
      text: t(`guestbook.wish.${noSecret ? 'secretGone' : 'secret'}`),
      off: noSecret,
    },
  ]
})

/** Whatever they had begun to write, or else a message not sent yet: of what may still go. */
function firstChoice(): string {
  const { screen, secret } = allowed.value
  if (props.noteOnly) return 'secret'
  if (screen > 0 && !isBlank(store.drafts.own)) return 'own'
  if (secret > 0 && !isBlank(store.drafts.secret)) return 'secret'
  if (screen <= 0) return 'secret'
  const sent = store.me?.messages.map((m) => m.publicText)
  const unsent = ready.value.find(({ texts }) => !texts.some((text) => sent?.includes(text)))
  return unsent?.id ?? 'own'
}
const choice = ref(firstChoice())
const isSecret = computed(() => choice.value === 'secret')
/** What they write themselves, if that is what they have chosen. */
const written = computed(() =>
  choice.value === 'own' || choice.value === 'secret' ? choice.value : null,
)
const draft = computed({
  get: () => (written.value ? store.drafts[written.value] : ''),
  set: (text) => written.value && (store.drafts[written.value] = text),
})
const words = computed(() =>
  (ready.value.find(({ id }) => id === choice.value)?.text ?? draft.value).trim(),
)
/** Their note has only just gone: the character says so, until they pick something. */
const justNoted = !props.noteOnly && store.outcome === 'kept'
const noted = ref(justNoted)
watch(choice, () => (noted.value = false))
const announced = ref('')
let announcing: ReturnType<typeof setTimeout> | undefined
onMounted(() => {
  if (!justNoted) return
  announcing = setTimeout(() => (announced.value = t('guestbook.wish.noteSaved')), ANNOUNCE_MS)
})
onUnmounted(() => clearTimeout(announcing))

const problem = ref<'empty' | 'long' | 'failed' | 'noteUnavailable' | ''>('')
watch([choice, draft], () => (problem.value = ''))
// the answer may be to a message sent from here before they left and came back
watch(
  () => store.outcome,
  (outcome) => {
    if (outcome === 'failed' || outcome === 'noteUnavailable') problem.value = outcome
    // on the next screen the character says what became of it
    else if (outcome) emit('done')
  },
)

const field = ref<{ focus: () => void } | null>(null)
/** A tap goes straight on to writing; the arrow keys may only be passing by. */
const tapping = ref(false)
watch(choice, () => tapping.value && field.value?.focus(), { flush: 'post' })
// their card may be gone: the owner changes the choices, or the last of a kind has been sent
watch(cards, (now) => {
  if (now.some((card) => card.id === choice.value && !card.off)) return
  // not a tap of theirs: the keyboard stays down
  tapping.value = false
  choice.value = firstChoice()
})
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
  const { screen, secret } = allowed.value
  if (props.noteOnly) return secret > 0 ? '' : t('guestbook.wish.noteNone')
  return screen > 0 || secret > 0 ? '' : t('guestbook.wish.none')
})
/** Everything the character may be saying, so that the picture does not change size. */
const lines = computed(() => [
  ...(noteAlone.value ? [] : ready.value.map(({ text }) => text)),
  t('guestbook.wish.hush'),
  ...(justNoted ? [t('guestbook.wish.noteSaved')] : []),
])

async function send() {
  if (store.sending) return
  if (isBlank(words.value) || left.value < 0) {
    problem.value = left.value < 0 ? 'long' : 'empty'
    return field.value?.focus()
  }
  problem.value = ''
  const draftSent = written.value
  const sent = await store.sendMessage(words.value, isSecret.value)
  if (sent && draftSent) store.drafts[draftSent] = ''
}

/**
 * Not this time. A note begun and skipped is dropped, or the next screen would open on it again; one
 * already on its way is kept until it has arrived.
 */
function putOff() {
  if (props.noteOnly && !store.sending) store.drafts.secret = ''
  emit('done')
}
</script>

<template>
  <form v-if="store.me" class="step" novalidate @submit.prevent="send">
    <GuestScene :avatar="store.me.guest.avatar" :name="store.me.guest.nickname" :room="lines">
      <p v-if="noted" class="wish-preview">{{ t('guestbook.wish.noteSaved') }}</p>
      <p v-else-if="isSecret" class="wish-preview">{{ t('guestbook.wish.hush') }}</p>
      <p v-else class="wish-preview wish-words">{{ words || '…' }}</p>
    </GuestScene>
    <p class="sr-only" role="status">{{ announced }}</p>

    <template v-if="shut">
      <p class="step-note" role="status" tabindex="-1" data-focus>{{ shut }}</p>
      <button type="button" class="bp-btn bp-btn--primary" @click="emit('done')">
        {{ t('guestbook.wish.back') }}
      </button>
    </template>

    <template v-else>
      <div v-if="noteAlone" class="step-ask">
        <h2 tabindex="-1" data-focus>{{ t('guestbook.wish.noteTitle') }}</h2>
        <p v-if="!noteOnly" class="step-note">{{ t('guestbook.wish.noMore') }}</p>
      </div>
      <fieldset
        v-else
        class="wishes"
        :class="{ 'is-long': long }"
        @pointerdown="tapping = true"
        @keydown="tapping = false"
      >
        <legend class="step-ask">
          <h2 tabindex="-1" data-focus>{{ t('guestbook.wish.title') }}</h2>
        </legend>
        <label
          v-for="card in cards"
          :key="card.id"
          class="wish"
          :class="{ 'is-chosen': choice === card.id, 'is-off': card.off }"
        >
          <input v-model="choice" type="radio" name="wish" :value="card.id" :disabled="card.off" />
          <PixelIcon :name="card.icon" />
          <span>{{ card.text }}</span>
        </label>
      </fieldset>

      <label v-if="written" class="wish-field">
        <span class="wish-label">
          {{ t(isSecret ? 'guestbook.wish.secretLabel' : 'guestbook.wish.ownLabel') }}
          <small :class="{ 'is-over': left < 0 }">{{ count }}</small>
        </span>
        <el-input
          ref="field"
          v-model="draft"
          type="textarea"
          :rows="3"
          :readonly="store.sending"
          @focus="bringUp"
        />
      </label>

      <div class="step-bar">
        <p class="step-problem" role="alert">
          {{ problem && t(`guestbook.wish.${problem}`) }}
        </p>
        <div class="wish-end">
          <button type="button" class="bp-btn" @click="putOff">
            {{ t(`guestbook.wish.${noteOnly ? 'skip' : 'later'}`) }}
          </button>
          <button type="submit" class="bp-btn bp-btn--primary">
            {{
              t(`guestbook.wish.${store.sending ? 'sending' : isSecret ? 'sendSecret' : 'send'}`)
            }}
          </button>
        </div>
      </div>
    </template>
  </form>
</template>

<style scoped>
.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* their own may run long; what we tell them is never cut */
.wish-words {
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

/* so that six of the longest still fit one screen */
.is-long .wish {
  gap: 4px;
  padding: 0 4px;
  font-size: 0.9375rem;
  line-height: 1.2;
}

.is-long .wish svg {
  flex: none;
  width: 28px;
  height: 28px;
}

.wish.is-chosen {
  border-color: var(--color-primary);
  background: var(--color-primary-soft);
}

.wish.is-off {
  opacity: 0.45;
  cursor: not-allowed;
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

  .is-long .wish {
    padding: 1px 3px;
    font-size: 0.875rem;
    line-height: 1.15;
  }
}

/* the narrowest phones: still room for "Congratulations" in one piece */
@media (max-width: 359px) {
  .is-long .wish {
    gap: 2px;
    padding-inline: 1px;
    font-size: 0.8125rem;
  }
}
</style>
