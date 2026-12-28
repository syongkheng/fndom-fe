<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import AppIcon from '@shared/components/common/AppIcon.vue'
import { momentsOf, timeAt, type Timeline } from '@/utilities/guestbook/replay'

/**
 * The replay's line, which can be clicked, tapped and dragged through, with a mark for each moment the
 * day played, and its clock, which lists those moments by name. Both are 24px tall in the bar and 44px
 * to touch.
 */

/** How far an arrow key goes, in ms of the replay. Page Up and Page Down go a tenth of the day. */
const KEY_MS = 5000
/** How wide the thumb is, as the styles have it. */
const THUMB = 16

const props = defineProps<{
  timeline: Timeline
  /** How far in the replay is, in ms. */
  position: number
  /** The screen's: whether a press on the list was meant for it. */
  meant: (event: MouseEvent) => boolean
}>()
const emit = defineEmits<{
  /** The line was let go of there. */
  jump: [to: number]
  /** A moment was picked by name. */
  pick: [at: number]
  /** The line is being held, or has been let go. */
  hold: [on: boolean]
  /** The bar has done its work. */
  hide: []
}>()
const { t, locale } = useI18n()

const range = ref<HTMLInputElement | null>(null)
/** Where the thumb has been put and not yet jumped to. */
const scrub = ref<number | null>(null)
/** Where the thumb was when it was taken hold of: it stays there under a still finger. */
const grabbed = ref<number | null>(null)
const shown = computed(() => scrub.value ?? grabbed.value ?? props.position)
/** The pointer that has the thumb: any other is let be. */
let holder: number | null = null

const clockOf = (time: number) =>
  new Date(time).toLocaleTimeString(locale.value, { hour: 'numeric', minute: '2-digit' })
const clock = computed(() => clockOf(timeAt(props.timeline, shown.value)))
const moments = computed(() =>
  momentsOf(props.timeline).map(({ cue, at, time }) => ({
    at,
    label: `${clockOf(time)} ${t(`guestbook.moments.name.${cue}`)}`,
  })),
)

/** The scene moves once the thumb is let go; until then only the time shown does. */
function commit() {
  if (scrub.value === null) return
  emit('jump', scrub.value)
  scrub.value = null
  grabbed.value = null
}

/*
 * A pointer is followed here rather than left to the input: iPhones are reported to move a range only
 * by its thumb, not from a tap on its line. The input's own handling of a mouse or a finger is stopped,
 * so that it neither moves the thumb under this one nor takes the focus. Keys and screen readers still
 * go by the input.
 */

/** Where along the day a pointer is: the thumb's middle goes from half its width in to half short. */
function under(x: number, line: DOMRect) {
  const share = (x - line.left - THUMB / 2) / (line.width - THUMB)
  return Math.max(0, Math.min(1, share)) * props.timeline.duration
}

function grab(event: PointerEvent) {
  if (event.button || holder !== null) return
  // a click must not leave the bar held open over the wall: the keyboard's focus goes, as it would
  // have by the press's default, which is stopped
  const focused = document.activeElement as HTMLElement | null
  focused?.blur()
  const input = range.value!
  const line = input.getBoundingClientRect()
  const thumb =
    line.left + THUMB / 2 + (line.width - THUMB) * (shown.value / props.timeline.duration)
  holder = event.pointerId
  input.setPointerCapture(event.pointerId)
  emit('hold', true)
  // a press on the thumb only takes hold of it; anywhere else puts it there
  if (Math.abs(event.clientX - thumb) > THUMB / 2) scrub.value = under(event.clientX, line)
  else grabbed.value = shown.value
}

function drag(event: PointerEvent) {
  if (event.pointerId === holder) {
    scrub.value = under(event.clientX, range.value!.getBoundingClientRect())
  }
}

/** Taken by the system for a gesture of its own: nothing moves. */
function cancel(event: PointerEvent) {
  if (event.pointerId === holder) scrub.value = null
}

/** Released, or after it was taken. */
function letGo(event: PointerEvent) {
  if (event.pointerId !== holder) return
  holder = null
  commit()
  grabbed.value = null
  emit('hold', false)
}

function onInput(event: Event) {
  if (holder === null) scrub.value = Number((event.target as HTMLInputElement).value)
}

function onChange() {
  if (holder === null) commit()
}

/** Keys move the thumb while held down, and the scene follows when they are let go. */
function onKey(event: KeyboardEvent) {
  if (event.metaKey || event.ctrlKey || event.altKey) return
  const { duration } = props.timeline
  const steps: Record<string, number> = {
    ArrowLeft: -KEY_MS,
    ArrowDown: -KEY_MS,
    ArrowRight: KEY_MS,
    ArrowUp: KEY_MS,
    PageDown: -duration / 10,
    PageUp: duration / 10,
    Home: -duration,
    End: duration,
  }
  const step = steps[event.key]
  if (step === undefined) return
  event.preventDefault()
  scrub.value = Math.max(0, Math.min(duration, shown.value + step))
}

const list = ref<HTMLSelectElement | null>(null)
/** The list was opened with a pointer, not a key. */
let pointed = false

/** Arrows open the list rather than change what nobody can see: every pick is made in it. */
function onListKey(event: KeyboardEvent) {
  // with Cmd, Ctrl or Alt an arrow is the browser's: back a page, and the like
  if (event.metaKey || event.ctrlKey || event.altKey) return
  pointed = false
  if (!event.key.startsWith('Arrow') || !list.value?.showPicker) return
  event.preventDefault()
  list.value.showPicker()
}

function onPick() {
  const at = Number(list.value!.value)
  // nothing stays picked, so that the same one can be picked again
  list.value!.selectedIndex = -1
  emit('pick', at)
  if (!pointed) return
  list.value!.blur()
  emit('hide')
}

onMounted(() => (list.value!.selectedIndex = -1))
</script>

<template>
  <div class="replay-track" :style="{ '--f': shown / timeline.duration }">
    <span class="replay-line" />
    <span
      v-for="(moment, i) in moments"
      :key="i"
      class="replay-mark"
      :style="{ '--f': moment.at / timeline.duration }"
      aria-hidden="true"
    />
    <input
      ref="range"
      type="range"
      class="replay-range"
      min="0"
      :max="timeline.duration"
      step="any"
      :value="shown"
      :aria-label="t('guestbook.replay.progress')"
      :aria-valuetext="clock"
      @pointerdown="grab"
      @pointermove="drag"
      @pointercancel="cancel"
      @lostpointercapture="letGo"
      @mousedown.prevent
      @touchstart.prevent
      @input="onInput"
      @change="onChange"
      @keydown="onKey"
      @keyup="commit"
      @blur="commit"
    />
  </div>
  <div class="replay-clock">
    <select
      ref="list"
      :aria-label="t('guestbook.replay.jump')"
      @pointerdown="pointed = true"
      @mousedown="meant($event) || $event.preventDefault()"
      @keydown="onListKey"
      @change="onPick"
    >
      <option v-for="(moment, i) in moments" :key="i" :value="moment.at">{{ moment.label }}</option>
      <option v-if="!moments.length" disabled>{{ t('guestbook.replay.noMoments') }}</option>
    </select>
    <span class="replay-time">
      <time>{{ clock }}</time>
      <AppIcon name="chevron" class="replay-caret" />
    </span>
  </div>
</template>

<style scoped>
/* as wide as the plain line was, and no taller than the row */
.replay-track {
  position: relative;
  flex: 1 1 10em;
  min-width: 0;
  height: 24px;
}

/* filled as far as the middle of the thumb, which goes from 8px in to 8px short */
.replay-line {
  position: absolute;
  inset: 9px 0;
  border-radius: 3px;
  background: linear-gradient(
    to right,
    #fbefe3 calc(8px + (100% - 16px) * var(--f)),
    rgba(251, 239, 227, 0.25) 0
  );
}

/* under the input, so that the thumb goes over them and they take no press */
.replay-mark {
  position: absolute;
  top: 5px;
  left: calc(8px + (100% - 16px) * var(--f));
  width: 4px;
  height: 14px;
  border-radius: 2px;
  background: #ffd65a;
  box-shadow: 0 0 0 1px #161426;
  transform: translateX(-50%);
  pointer-events: none;
}

/* 44px to touch: what is over the 24px of the row reaches up, and into the gap below */
.replay-range {
  position: absolute;
  top: -16px;
  left: 0;
  box-sizing: border-box;
  width: 100%;
  height: 44px;
  margin: 0;
  padding: 16px 0 4px;
  border: 0;
  background: transparent;
  appearance: none;
  cursor: pointer;
  touch-action: none;
}

.replay-range::-webkit-slider-runnable-track {
  height: 24px;
  background: transparent;
}

.replay-range::-webkit-slider-thumb {
  width: 16px;
  height: 16px;
  margin-top: 4px;
  border: 0;
  border-radius: 50%;
  background: #fbefe3;
  box-shadow: 0 0 0 2px #161426;
  appearance: none;
}

.replay-range::-moz-range-track {
  background: transparent;
}

.replay-range::-moz-range-thumb {
  width: 16px;
  height: 16px;
  border: 0;
  border-radius: 50%;
  background: #fbefe3;
  box-shadow: 0 0 0 2px #161426;
}

/* the ring goes round the thumb */
.replay-range:focus-visible {
  outline: none;
}

.replay-range:focus-visible::-webkit-slider-thumb {
  outline: 2px solid #ffd65a;
  outline-offset: 2px;
}

.replay-range:focus-visible::-moz-range-thumb {
  outline: 2px solid #ffd65a;
  outline-offset: 2px;
}

.replay-clock {
  position: relative;
  flex: none;
}

/* the clock is what is seen; the list lies over it, 44px to touch */
.replay-clock select {
  position: absolute;
  top: -16px;
  left: 0;
  width: 100%;
  height: 44px;
  border: 0;
  opacity: 0;
  font-size: 1rem;
  cursor: pointer;
}

option {
  background: #fbefe3;
  color: #161426;
}

.replay-time {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  box-sizing: border-box;
  min-width: 44px;
  height: 24px;
  padding: 0 8px;
  border-radius: var(--radius-sm);
  background: rgba(251, 239, 227, 0.1);
  color: #fbefe3;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
  /* presses go through to the list: the chevron, being turned, is painted over it */
  pointer-events: none;
}

.replay-clock select:hover + .replay-time {
  background: rgba(251, 239, 227, 0.22);
}

.replay-clock select:focus-visible + .replay-time {
  outline: 2px solid #ffd65a;
}

/* down to the chevron's size, and turned to point down */
.replay-caret {
  width: 12px;
  height: 12px;
  transform: rotate(90deg);
}

/* the narrowest phones: the line needs the room */
@media (max-width: 374px) {
  .replay-time {
    padding: 0 4px;
    font-size: 0.8rem;
  }
}
</style>
