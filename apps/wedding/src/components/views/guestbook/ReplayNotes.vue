<script setup lang="ts">
import { nextTick, onMounted, onUnmounted, ref, useId, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { GuestbookAvatar, GuestbookReplayNote } from '@/interfaces/Guestbook.model'
import { prefersStill } from '@/utilities/guestbook/ambient'
import { tidyLines } from '@/utilities/guestbook/text'
import AvatarSprite from './AvatarSprite.vue'

/**
 * The secret notes beside a replay: each comes in at the bottom, and the older ones drift up at a reading
 * pace, none of them skipped. Nothing here is announced: they are there for whoever looks.
 */
/** In px a second for 16px text; larger text drifts that much faster. */
const PACE = 27
/** After a scroll by hand the drift waits this long. */
const HAND_MS = 10_000
const SCROLL_KEYS = ['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ']

const props = defineProps<{
  /** Those out by now, oldest first. */
  notes: GuestbookReplayNote[]
  /** How many the day has in all. */
  total: number
  status: 'loading' | 'failed' | 'signedOut' | 'ready'
  avatars: Map<number, GuestbookAvatar>
  /** Still, while the replay is. */
  held: boolean
  /** Counts the jumps in the replay. */
  jumps: number
}>()
const emit = defineEmits<{ retry: [] }>()
const { t } = useI18n()
const heading = useId()

const scroller = ref<HTMLElement | null>(null)
let frame = 0
let last = 0
/** How far the drift has got, in px: a browser may round what it is told. */
let at = 0
/** The way not yet gone, in px. */
let owed = 0
let handUntil = 0

const byHand = () => {
  handUntil = performance.now() + HAND_MS
}

/** With less motion: how far to go for the next note to be wholly in view, never a whole page. */
function toNext(el: HTMLElement): number {
  const bottom = at + el.clientHeight
  const next = [...el.querySelectorAll('li')].find(
    (li) => li.offsetTop + li.offsetHeight > bottom + 1,
  )
  return next ? Math.min(next.offsetTop + next.offsetHeight - bottom, el.clientHeight * 0.8) : 0
}

function drift(now: number) {
  frame = requestAnimationFrame(drift)
  // a tab that was hidden does not leap ahead on its return
  const passed = Math.min(now - (last || now), 100)
  last = now
  const el = scroller.value
  if (!el) return
  // moved by hand, or by the browser as the list changed: carry on from there
  if (Math.abs(el.scrollTop - at) > 2) {
    at = el.scrollTop
    owed = 0
  }
  const end = el.scrollHeight - el.clientHeight
  if (props.held || now < handUntil || at >= end - 1) return
  owed += (PACE * parseFloat(getComputedStyle(el).fontSize) * passed) / 16 / 1000
  const still = prefersStill()
  // with less motion it stands, then steps once it would have drifted that far
  const step = still ? toNext(el) : owed
  if (!step || (still && owed < step)) return
  at = Math.min(end, at + step)
  owed = 0
  el.scrollTop = at
}

/** After a jump the newest shows at once: those skipped over are not drifted through. */
function showNewest() {
  const el = scroller.value
  const newest = el?.querySelector<HTMLElement>('li:last-child')
  if (!el || !newest) return
  // the end of the list, or the top of a note too long to be seen whole
  el.scrollTop = Math.min(newest.offsetTop, el.scrollHeight - el.clientHeight)
  handUntil = 0
}
// once the list is on the screen: it is not shown while it is empty
watch(
  () => props.jumps,
  () => void nextTick(showNewest),
)

function onKey(event: KeyboardEvent) {
  if (SCROLL_KEYS.includes(event.key)) byHand()
}

onMounted(() => (frame = requestAnimationFrame(drift)))
onUnmounted(() => cancelAnimationFrame(frame))
</script>

<template>
  <section class="replay-notes">
    <h2 :id="heading">{{ t('guestbook.replay.notes.heading') }}</h2>

    <p v-if="status === 'loading'" class="notes-state">
      {{ t('guestbook.replay.notes.loading') }}
    </p>
    <div v-else-if="status !== 'ready'" class="notes-state">
      <p role="status">
        {{ t(status === 'failed' ? 'guestbook.replay.notes.failed' : 'guestbook.admin.signedOut') }}
      </p>
      <button type="button" class="notes-retry" @click="emit('retry')">
        {{ t('guestbook.state.retry') }}
      </button>
    </div>
    <p v-else-if="!notes.length" class="notes-state">
      {{ t(total ? 'guestbook.replay.notes.yet' : 'guestbook.replay.notes.none') }}
    </p>

    <div
      v-show="notes.length"
      ref="scroller"
      class="notes-scroll"
      role="region"
      tabindex="0"
      :aria-labelledby="heading"
      @wheel.passive="byHand"
      @touchstart.passive="byHand"
      @touchmove.passive="byHand"
      @pointerdown="byHand"
      @keydown="onKey"
    >
      <ul>
        <li v-for="note in notes" :key="note.id" class="note">
          <AvatarSprite
            v-if="avatars.has(note.guestId)"
            class="note-who"
            :avatar="avatars.get(note.guestId)!"
          />
          <div class="note-words">
            <p class="note-name">{{ note.nickname }}</p>
            <p class="note-text">
              {{ note.unreadable ? t('guestbook.replay.notes.unreadable') : tidyLines(note.text) }}
            </p>
          </div>
        </li>
      </ul>
    </div>
  </section>
</template>

<style scoped>
.replay-notes {
  display: flex;
  flex-direction: column;
  gap: 0.5em;
  box-sizing: border-box;
  height: 100%;
  padding: 0.5em 0.75em;
  color: #fbefe3;
  /* grows with the screen as the speech bubbles do, to be read from across the room */
  font-size: clamp(1rem, min(2.1vh, 1.2vw), 3rem);
  container-type: inline-size;
}

/* below the picture the notes have the screen's whole width: sized as the bubbles are */
@media (orientation: portrait) {
  .replay-notes {
    font-size: clamp(1rem, min(2.1vh, 1.9vw), 3rem);
  }
}

h2 {
  margin: 0;
  color: #ffd65a;
  font-size: 1.15em;
  line-height: 1.3;
  text-align: center;
}

p {
  margin: 0;
}

.notes-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  text-align: center;
  line-height: 1.5;
}

.notes-retry {
  min-height: 44px;
  padding: 8px 16px;
  border: 0;
  border-radius: var(--radius-sm);
  background: rgba(251, 239, 227, 0.14);
  color: inherit;
  font-family: inherit;
  font-size: inherit;
  font-weight: 700;
  cursor: pointer;
}

.notes-scroll {
  /* the notes are measured from its top */
  position: relative;
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: rgba(251, 239, 227, 0.3) transparent;
}

.notes-scroll:focus-visible {
  outline: 2px solid #ffd65a;
  outline-offset: -2px;
}

ul {
  display: flex;
  flex-direction: column;
  gap: 0.5em;
  margin: 0;
  padding: 0;
  list-style: none;
}

.note {
  display: flex;
  align-items: flex-start;
  gap: 0.5em;
  padding: 0.5em 0.75em 0.75em 0.5em;
  border-radius: var(--radius-sm);
  background: rgba(251, 239, 227, 0.08);
}

.note-who {
  --u: 2;
  flex: none;
}

/* a slim column keeps its width for the words */
@container (max-width: 18rem) {
  .note-who {
    --u: 1;
  }
}

/* larger characters only on a large screen, where the words are larger too */
@media (min-width: 1600px) and (min-height: 900px) {
  @container (min-width: 36rem) {
    .note-who {
      --u: 3;
    }
  }

  @container (min-width: 52rem) {
    .note-who {
      --u: 4;
    }
  }
}

.note-words {
  flex: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

.note-name {
  color: #ffd65a;
  font-size: 0.85em;
  font-weight: 700;
}

.note-text {
  line-height: 1.5;
  white-space: pre-wrap;
}

@media (prefers-reduced-motion: no-preference) {
  .note {
    animation: note-in 0.8s ease-out;
  }
}

@keyframes note-in {
  from {
    opacity: 0;
  }
}
</style>
