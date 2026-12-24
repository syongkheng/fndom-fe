<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@/components/common/AppIcon.vue'
import { HI_MS } from '@/constants/Guestbook'
import { useGuestbookGuestStore } from '@/stores/guestbookGuest'

/** 4 steps a second stays inside the server's 5 actions a second. */
const REPEAT_MS = 250
const DIRECTIONS = ['up', 'left', 'right', 'down'] as const
type Direction = (typeof DIRECTIONS)[number]

const { t } = useI18n()
const store = useGuestbookGuestStore()

const ready = computed(() => store.connection === 'open' && !store.me?.event.isPaused)
const hasGreeting = computed(() => !!store.me?.messages.some((m) => m.publicText))

const waving = ref(false)
let waveTimer: ReturnType<typeof setTimeout> | undefined
let timer: ReturnType<typeof setInterval> | undefined

function sayHi() {
  store.act('say_hi')
  waving.value = true
  clearTimeout(waveTimer)
  waveTimer = setTimeout(() => (waving.value = false), HI_MS)
}

const feedback = computed(() => {
  if (waving.value) return t('guestbook.controller.hiSent')
  return store.greetWait ? t('guestbook.controller.greetingSent') : ''
})

function stop() {
  clearInterval(timer)
  timer = undefined
}

function hold(direction: Direction, event: PointerEvent) {
  if (event.button !== 0 || !ready.value) return
  stop()
  store.act(direction)
  timer = setInterval(() => store.act(direction), REPEAT_MS)
}

/** Keyboard and screen readers "click" without a pointer (detail 0). */
function press(direction: Direction, event: MouseEvent) {
  if (event.detail === 0) store.act(direction)
}

onUnmounted(() => {
  stop()
  clearTimeout(waveTimer)
})
</script>

<template>
  <div class="controller">
    <p v-if="store.me?.event.isPaused" class="controller-note" role="status">
      {{ t('guestbook.controller.paused') }}
    </p>
    <p v-else-if="store.connection !== 'open'" class="controller-note" role="status">
      {{ t('guestbook.controller.reconnecting') }}
    </p>
    <p v-else class="controller-note">{{ t('guestbook.controller.hint') }}</p>

    <div class="pad" @contextmenu.prevent>
      <button
        v-for="d in DIRECTIONS"
        :key="d"
        type="button"
        class="bp-btn pad-btn"
        :class="`pad-btn--${d}`"
        :disabled="!ready"
        :aria-label="t(`guestbook.controller.${d}`)"
        @pointerdown="hold(d, $event)"
        @pointerup="stop"
        @pointerleave="stop"
        @pointercancel="stop"
        @click="press(d, $event)"
      >
        <AppIcon name="chevron" size="32" />
      </button>
    </div>

    <div class="says">
      <button type="button" class="bp-btn says-btn" :disabled="!ready" @click="sayHi">
        {{ t(waving ? 'guestbook.controller.waving' : 'guestbook.controller.sayHi') }}
      </button>
      <button
        type="button"
        class="bp-btn bp-btn--primary says-btn"
        :disabled="!ready || !hasGreeting || store.greetWait > 0"
        @click="store.act('say_greeting')"
      >
        {{
          store.greetWait
            ? t('guestbook.controller.greetingWait', { n: store.greetWait })
            : t('guestbook.controller.sayGreeting')
        }}
      </button>
    </div>
    <p class="controller-note controller-feedback" role="status">{{ feedback }}</p>
    <p v-if="!hasGreeting" class="controller-note">{{ t('guestbook.controller.noGreeting') }}</p>
  </div>
</template>

<style scoped>
.controller {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.controller-note {
  margin: 0;
  text-align: center;
  font-size: 0.85rem;
  color: var(--color-text-secondary);
}

.pad {
  display: grid;
  grid-template-areas:
    '. up .'
    'left . right'
    '. down .';
  grid-template-columns: repeat(3, 80px);
  grid-template-rows: repeat(3, 80px);
  gap: 4px;
  user-select: none;
  -webkit-user-select: none;
  -webkit-touch-callout: none;
}

.pad-btn {
  display: grid;
  place-items: center;
  border-radius: var(--radius);
  touch-action: none;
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

.pad-btn--up :deep(svg) {
  transform: rotate(-90deg);
}
.pad-btn--left :deep(svg) {
  transform: rotate(180deg);
}
.pad-btn--down :deep(svg) {
  transform: rotate(90deg);
}

/* kept in the page while empty, so screen readers hear what appears in it */
.controller-feedback:empty {
  position: absolute;
}

.says {
  display: flex;
  gap: 12px;
  width: 100%;
}

.says-btn {
  flex: 1;
  min-height: 56px;
  font-size: 1rem;
}
</style>
