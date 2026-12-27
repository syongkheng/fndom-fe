<script setup lang="ts">
import { onMounted, onUnmounted, ref, shallowRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { GuestbookAction, GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { characters } from '@/utilities/guestbook/cast'
import { createTryParty, type PhonePage } from '@/utilities/guestbook/tryParty'
import DemoPhone from './DemoPhone.vue'
import DemoWall from './DemoWall.vue'

/**
 * The demo itself: the big screen and a guest's phone, side by side on the page, or one over the
 * other when it has the whole screen (`full`). Loaded only when it is shown.
 */
const props = defineProps<{ full?: boolean }>()
const { t, tm, rt, locale } = useI18n()

function start(avatar: GuestbookAvatar) {
  const list = (path: string) => (tm(path) as string[]).map((entry) => rt(entry))
  return createTryParty(
    {
      title: t('guestbook.demo.title'),
      names: list('guestbook.demo.names'),
      messages: list('guestbook.demo.messages'),
    },
    t('guestbook.landing.try.you'),
    avatar,
  )
}

const people = characters()
// not deeply reactive: the screen draws it anew each frame
const party = shallowRef(start(people[Math.floor(Math.random() * people.length)]!))
const page = ref<PhonePage>('play')
const serial = ref(0)

// built again in the new language, the visitor looking the same
watch(locale, () => {
  party.value = start(party.value.controls.me!.guest.avatar)
  page.value = 'play'
  serial.value++
})

const ARROWS: Partial<Record<string, GuestbookAction>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
}
/** As fast as holding an arrow on the phone. */
const STEP_MS = 250
let steppedAt = 0

/** The arrow keys walk, while the focus is in the demo and not on something that uses them. */
function onKey(event: KeyboardEvent) {
  const direction = ARROWS[event.key]
  if (!direction || page.value !== 'play') return
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
  if ((event.target as Element).closest('input, textarea, select')) return
  event.preventDefault()
  if (event.repeat && event.timeStamp - steppedAt < STEP_MS) return
  steppedAt = event.timeStamp
  party.value.controls.act(direction)
}

const root = ref<HTMLElement | null>(null)
/** The screen rests while none of the demo can be seen, where the browser can tell. */
const onScreen = ref(typeof IntersectionObserver === 'undefined')
let observer: IntersectionObserver | undefined
let keys: HTMLElement | undefined

onMounted(() => {
  const el = root.value!
  // full screen, the focus may be on the dialog or its Close button: they are the demo too
  keys = el.closest<HTMLElement>('.el-dialog') ?? el
  keys.addEventListener('keydown', onKey)
  if (typeof IntersectionObserver === 'undefined') return
  observer = new IntersectionObserver(([entry]) => (onScreen.value = !!entry?.isIntersecting))
  observer.observe(el)
})
onUnmounted(() => {
  keys?.removeEventListener('keydown', onKey)
  observer?.disconnect()
})
</script>

<template>
  <!-- it takes the focus on a click anywhere in it, so that the arrow keys then walk -->
  <div ref="root" class="board" :class="{ 'board--full': props.full }" tabindex="-1">
    <p v-if="full" class="board-demo">{{ t('guestbook.landing.try.demo') }}</p>

    <div class="board-screen">
      <h3 class="board-label">{{ t('guestbook.landing.try.screen') }}</h3>
      <div class="board-tv">
        <DemoWall :key="serial" :party="party" :running="onScreen" />
      </div>
      <span v-if="!full" class="board-stand" aria-hidden="true" />
    </div>

    <div class="board-phone">
      <h3 class="board-label">{{ t('guestbook.landing.try.phone') }}</h3>
      <div class="board-frame">
        <DemoPhone :key="serial" v-model:page="page" :party="party" :compact="full" />
      </div>
    </div>
  </div>
</template>

<style scoped>
.board {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  align-items: start;
  gap: 24px;
  outline: none;
}

.board-screen,
.board-phone {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.board-label {
  margin-bottom: 8px;
  font-size: 1.05rem;
  font-weight: 800;
  color: var(--color-heading);
}

.board-tv {
  position: relative;
  aspect-ratio: 4 / 3;
  border: 8px solid #2b1b14;
  border-radius: 16px;
  overflow: hidden;
  background: #74bfe0;
}

.board-tv :deep(.demo-wall) {
  position: absolute;
  inset: 0;
}

.board-stand {
  align-self: center;
  width: 32%;
  height: 8px;
  border-radius: 0 0 8px 8px;
  background: #2b1b14;
}

/* a small phone's screen, 320 wide */
.board-frame {
  width: 336px;
  height: 632px;
  border: 8px solid #2b1b14;
  border-radius: 36px;
  overflow: hidden;
  background: var(--color-background);
}

/* dark on dark: a fine edge shows where the screens end */
html.dark .board-tv,
html.dark .board:not(.board--full) .board-frame {
  box-shadow: 0 0 0 1px var(--color-border);
}

.board--full {
  display: flex;
  flex-direction: column;
  align-items: stretch;
  gap: 8px;
  min-height: 100%;
}

.board-demo {
  font-size: 0.9rem;
  line-height: 1.35;
  text-align: center;
  color: var(--color-text-secondary);
}

/* the big screen takes whatever the controls leave, within reason */
.board--full .board-screen {
  flex: 1 0 240px;
  max-height: min(440px, 100vw);
}

.board--full .board-label {
  margin-bottom: 4px;
  font-size: 0.95rem;
}

.board--full .board-tv {
  flex: 1;
  aspect-ratio: auto;
  border-width: 4px;
  border-radius: 12px;
}

/* a real phone needs no frame of one */
.board--full .board-frame {
  width: auto;
  height: auto;
  border: 0;
  border-radius: 0;
  overflow: visible;
  background: none;
}
</style>
