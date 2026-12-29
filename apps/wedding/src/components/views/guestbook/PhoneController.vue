<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { HI_MS, HOP_MS } from '@/constants/Guestbook'
import type { RoomFarewell } from '@/interfaces/Guestbook.model'
import { useGuestControls } from '@/stores/guestControls'
import GuestScene from './GuestScene.vue'
import RoomPicture from './RoomPicture.vue'
import PixelIcon from './PixelIcon.vue'

/** 4 steps a second stays inside the server's 5 actions a second. */
const REPEAT_MS = 250
const DIRECTIONS = ['up', 'left', 'right', 'down'] as const
type Direction = (typeof DIRECTIONS)[number]
/** All the character may have to say here. */
const LINES = [
  'hello',
  'closed',
  'hiSent',
  'unsent',
  'kept',
  'goodbye',
  'shown',
  'paused',
  'reconnecting',
] as const

const emit = defineEmits<{ wish: []; look: [] }>()
const { t, locale } = useI18n()
const store = useGuestControls()

const ready = computed(() => store.connection === 'open' && !store.me?.event.isPaused)
const isOpen = computed(() => !!store.me?.event.isOpen)
const hasWish = computed(() => !!store.me?.messages.some((m) => m.publicText))
const left = computed(() => store.me?.messagesRemaining ?? 0)
/** Notes to the couple are counted apart, but not by an older server. */
const notesLeft = computed(() => store.me?.secretNotesRemaining ?? left.value)

const waving = ref(false)
const walking = ref(false)
const jumping = ref(false)
let jumpTimer: ReturnType<typeof setTimeout> | undefined
let waveTimer: ReturnType<typeof setTimeout> | undefined
let timer: ReturnType<typeof setInterval> | undefined

/** What the room view has of a farewell; null with no picture, when the cue is all there is. */
const seen = ref<RoomFarewell | null>(null)
/** While the room says goodbye nobody can be walked about. */
const leaving = computed(() => (seen.value ? seen.value !== 'none' : store.moment === 'farewell'))
/** Only a guest seen to be still in the room is sure to be there to wave. */
const mayWave = computed(() => !leaving.value || seen.value === 'in')

const line = computed<(typeof LINES)[number]>(() => {
  if (store.me?.event.isPaused) return 'paused'
  if (store.connection !== 'open') return 'reconnecting'
  if (waving.value) return 'hiSent'
  if (store.outcome === 'failed' || store.outcome === 'noteUnavailable') return 'unsent'
  if (store.outcome === 'kept') return 'kept'
  // a message asked for on the way out still goes up, so it is still worth looking up for
  if (store.greetWait) return 'shown'
  if (leaving.value) return 'goodbye'
  return isOpen.value ? 'hello' : 'closed'
})
/** Everything that may be said, by either picture. */
const lines = computed(() => LINES.map((other) => t(`guestbook.controller.${other}`)))
/** In the strip under the room a line may run on; Chinese has no spaces to put between. */
const flat = (text: string) => text.replace(/\n/g, locale.value === 'zh' ? '' : ' ')
const roomLines = computed(() =>
  [...lines.value, t('guestbook.controller.room.tap'), t('guestbook.controller.room.back')].map(
    flat,
  ),
)
/** Under the room, the greeting also says what a tap on the picture does, where one does anything. */
function said(live: boolean, whole: boolean, held: boolean) {
  if (!live) return t(`guestbook.controller.${line.value}`)
  if (line.value !== 'hello' || held) return flat(t(`guestbook.controller.${line.value}`))
  return flat(t(`guestbook.controller.room.${whole ? 'back' : 'tap'}`))
}
const mood = computed(() => {
  if (jumping.value) return 'jump'
  if (walking.value) return 'walk'
  return waving.value ? 'wave' : 'idle'
})

function sayHi() {
  store.act('say_hi')
  waving.value = true
  clearTimeout(waveTimer)
  waveTimer = setTimeout(() => (waving.value = false), HI_MS)
}

/** Not disabled mid-hop, which would flicker: a tap before landing is simply ignored. */
function jump() {
  if (jumping.value) return
  store.act('jump')
  jumping.value = true
  jumpTimer = setTimeout(() => (jumping.value = false), HOP_MS)
}

function stop() {
  clearInterval(timer)
  walking.value = false
}

// an arrow still held as the goodbye begins lets go
watch(leaving, (on) => on && stop())

function hold(direction: Direction, event: PointerEvent) {
  if (event.button !== 0 || !ready.value || leaving.value) return
  stop()
  store.act(direction)
  walking.value = true
  timer = setInterval(() => store.act(direction), REPEAT_MS)
}

/** Keyboard and screen readers "click" without a pointer (detail 0). */
function press(direction: Direction, event: MouseEvent) {
  if (event.detail === 0) store.act(direction)
}

onUnmounted(() => {
  stop()
  clearTimeout(waveTimer)
  clearTimeout(jumpTimer)
})
</script>

<template>
  <section v-if="store.me" class="step" :class="{ 'step--room': store.room }">
    <!-- the demo's phone has its big screen beside it -->
    <RoomPicture
      v-if="store.room"
      :avatar="store.me.guest.avatar"
      :name="store.me.guest.nickname"
      :mood="mood"
      :lines="roomLines"
      @farewell="seen = $event"
    >
      <template #default="{ live, whole, held }">
        <p role="status" tabindex="-1" data-focus>{{ said(live, whole, held) }}</p>
      </template>
    </RoomPicture>
    <GuestScene
      v-else
      :avatar="store.me.guest.avatar"
      :name="store.me.guest.nickname"
      :mood="mood"
      :room="lines"
    >
      <p role="status" tabindex="-1" data-focus>{{ said(false, false, false) }}</p>
    </GuestScene>

    <div class="pad" @contextmenu.prevent>
      <button
        v-for="d in DIRECTIONS"
        :key="d"
        type="button"
        class="pad-btn"
        :class="`pad-btn--${d}`"
        :disabled="!ready || leaving"
        :aria-label="t(`guestbook.controller.${d}`)"
        @pointerdown="hold(d, $event)"
        @pointerup="stop"
        @pointerleave="stop"
        @pointercancel="stop"
        @click="press(d, $event)"
      >
        <PixelIcon name="arrow" />
      </button>
    </div>

    <div class="step-more">
      <!-- two quick ones in the room of one, so that the screen is no taller -->
      <div class="quick">
        <button type="button" class="bp-btn says" :disabled="!ready || !mayWave" @click="sayHi">
          <PixelIcon name="hi" />
          {{ t('guestbook.controller.sayHi') }}
        </button>
        <button type="button" class="bp-btn says" :disabled="!ready || leaving" @click="jump">
          <PixelIcon name="jump" />
          {{ t('guestbook.controller.jump') }}
        </button>
      </div>
      <button
        v-if="hasWish"
        type="button"
        class="bp-btn says"
        :disabled="!ready || store.greetWait > 0"
        @click="store.act('say_greeting')"
      >
        <PixelIcon name="wish" />
        {{
          store.greetWait
            ? t('guestbook.controller.greetingWait', { n: store.greetWait })
            : t('guestbook.controller.sayGreeting')
        }}
      </button>
      <button
        v-else
        type="button"
        class="bp-btn bp-btn--primary says"
        :disabled="!isOpen"
        @click="emit('wish')"
      >
        <PixelIcon name="wish" />
        {{ t('guestbook.controller.firstWish') }}
      </button>
    </div>

    <div class="step-more">
      <button
        v-if="hasWish"
        type="button"
        class="bp-btn"
        :disabled="!isOpen || (!left && !notesLeft)"
        @click="emit('wish')"
      >
        <span v-if="left">
          {{ t('guestbook.controller.moreWishes') }}
          <small>{{ t('guestbook.controller.wishesLeft', { n: left }) }}</small>
        </span>
        <template v-else-if="notesLeft">{{ t('guestbook.wish.secret') }}</template>
        <template v-else>{{ t('guestbook.controller.noWishes') }}</template>
      </button>
      <button type="button" class="bp-btn" :disabled="!isOpen" @click="emit('look')">
        {{ t('guestbook.avatar.edit') }}
      </button>
    </div>
  </section>
</template>

<style scoped>
.pad {
  --pad: clamp(72px, min(16dvh, 27vw), 112px);
  align-self: center;
  display: grid;
  grid-template-areas:
    '. up .'
    'left down right';
  grid-template-columns: repeat(3, var(--pad));
  grid-auto-rows: var(--pad);
  gap: 4px;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.pad-btn {
  display: grid;
  place-items: center;
  border: 2px solid var(--color-border);
  border-radius: 24px;
  background: var(--color-background-soft);
  box-shadow: 0 4px 0 var(--color-border);
  cursor: pointer;
  touch-action: none;
}

.pad-btn:active:not(:disabled) {
  border-color: var(--color-primary);
  box-shadow: none;
  transform: translateY(4px);
}

.pad-btn:focus-visible {
  outline: 3px solid var(--color-primary);
  outline-offset: 2px;
}

.pad-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.pad-btn--up {
  grid-area: up;
}
.pad-btn--left {
  grid-area: left;
}
.pad-btn--right {
  grid-area: right;
}
.pad-btn--down {
  grid-area: down;
}

.pad-btn svg {
  width: 56px;
  height: 56px;
}

.pad-btn--up svg {
  transform: rotate(180deg);
}
.pad-btn--left svg {
  transform: rotate(90deg);
}
.pad-btn--right svg {
  transform: rotate(-90deg);
}

.says {
  min-height: 64px;
  padding: 8px 12px;
}

/* the room takes its share of a short screen, and the arrows give it */
@media (max-height: 720px) {
  .step--room .pad {
    --pad: clamp(56px, 11dvh, 80px);
  }

  .step--room .pad-btn svg {
    width: 40px;
    height: 40px;
  }
}

/* one below the other in large text */
.quick {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.quick .bp-btn {
  flex: 1 1 0;
  flex-direction: column;
  gap: 0;
  padding: 4px;
}

small {
  display: block;
  font-size: 0.9375rem;
  font-weight: 400;
  color: var(--color-text-secondary);
}

/* "Show my message" and its neighbours keep to two lines on a narrow phone */
@media (max-width: 374px) {
  .step-more > .bp-btn {
    gap: 4px;
    padding-inline: 6px;
    font-size: 1rem;
  }
}

@media (max-width: 359px), (max-height: 640px) {
  .pad-btn svg {
    width: 42px;
    height: 42px;
  }

  .says {
    min-height: 56px;
  }

  .says svg {
    width: 28px;
    height: 28px;
  }
}
</style>
