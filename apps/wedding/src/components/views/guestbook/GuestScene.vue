<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { prefersStill } from '@/utilities/guestbook/ambient'
import { drawPostcard, paintPostcard, POSTCARD } from '@/utilities/guestbook/postcard'
import type { Stance } from '@/utilities/guestbook/sprite'

/**
 * The garden from the big screen, on the phone: the newlyweds under their arch, or a guest with their
 * name at their feet. What is in the slot, the guest says; `room` is everything they may say there.
 */
const TICK_MS = 250
/** How high each tick of a jump is, in art pixels: one hop, `HOP_MS` long, then down. */
const HOP = [3, 6, 3]
const MOODS = {
  idle: (tick) => ({ blink: tick % 14 === 13 }),
  wave: (tick) => ({ arms: tick % 2 ? 'wave2' : 'wave1' }),
  walk: (tick) => ({ step: tick % 2 ? 2 : 1 }),
  jump: () => ({ arms: 'cheer' }),
} satisfies Record<string, (tick: number) => Stance>

const props = withDefaults(
  defineProps<{
    avatar?: GuestbookAvatar
    name?: string
    mood?: keyof typeof MOODS
    room?: readonly string[]
  }>(),
  { mood: 'idle' },
)
const height = props.avatar ? POSTCARD.scene : POSTCARD.welcome
/** From the middle of the picture to the middle of the guest. */
const aside = POSTCARD.width / 2 - POSTCARD.guest

const canvas = ref<HTMLCanvasElement | null>(null)
const garden = document.createElement('canvas')
garden.width = POSTCARD.width
garden.height = height
let tick = 0
let timer: ReturnType<typeof setInterval> | undefined

function draw() {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx) return
  ctx.drawImage(garden, 0, 0)
  const lift = props.mood === 'jump' && !prefersStill() ? (HOP[tick] ?? 0) : 0
  drawPostcard(ctx, props.avatar ?? null, MOODS[props.mood](tick), lift)
}

onMounted(() => {
  const ctx = garden.getContext('2d')
  if (ctx) paintPostcard(ctx, !props.avatar)
  draw()
  if (prefersStill()) return
  timer = setInterval(() => {
    tick++
    draw()
  }, TICK_MS)
})
onUnmounted(() => clearInterval(timer))
watch(
  () => [props.avatar, props.mood],
  () => {
    tick = 0
    draw()
  },
)
</script>

<template>
  <div class="scene">
    <canvas ref="canvas" :width="POSTCARD.width" :height="height" aria-hidden="true" />
    <div v-if="$slots.default" class="scene-says">
      <slot />
      <!-- unseen, and as tall as the longest, so that nothing below moves when the words change -->
      <p v-for="line in room" :key="line" class="scene-room" aria-hidden="true">{{ line }}</p>
    </div>
    <p v-if="name" class="scene-name">
      <span>{{ name }}</span>
    </p>
  </div>
</template>

<style scoped>
.scene {
  position: relative;
  display: flex;
  flex: none;
  align-items: center;
  min-height: calc(v-bind(height) * var(--u) * 1px);
  border-radius: var(--radius);
  overflow: hidden;
  /* the top of the sky, for when large text makes this taller than the picture */
  background: #74bfe0;
}

.scene canvas {
  position: absolute;
  bottom: 0;
  left: 50%;
  width: calc(v-bind('POSTCARD.width') * var(--u) * 1px);
  height: calc(v-bind(height) * var(--u) * 1px);
  margin-left: calc(v-bind('POSTCARD.width') / -2 * var(--u) * 1px);
  image-rendering: pixelated;
}

/* beside the guest, with its tail at their face */
.scene-says {
  position: relative;
  display: grid;
  align-items: center;
  margin: 8px 8px calc(1.5rem + 8px) calc(50% - (v-bind(aside) - 16) * var(--u) * 1px + 8px);
  padding: 8px 16px;
  border: 2px solid #33232f;
  border-radius: var(--radius);
  background: #fff;
  color: #33232f;
  /* not so large on a narrow phone that words break in two */
  font-size: min(1.125rem, 9vw);
  font-weight: 700;
  line-height: 1.3;
  /* the wording says where a new line starts */
  white-space: pre-line;
  overflow-wrap: anywhere;
}

.scene-says :deep(> *) {
  grid-area: 1 / 1;
  color: inherit;
  font-size: inherit;
  font-weight: inherit;
  line-height: inherit;
}

.scene-room {
  visibility: hidden;
}

/* a small or short phone: less around the words, so that a long line still leaves the step on one screen */
@media (max-width: 359px), (max-height: 640px) {
  .scene-says {
    margin-top: 4px;
    margin-right: 4px;
    margin-bottom: calc(1.5rem + 4px);
    padding: 4px 10px;
    line-height: 1.2;
  }
}

.scene-says::before {
  content: '';
  position: absolute;
  top: calc(50% - 4px);
  left: -8px;
  width: 12px;
  height: 12px;
  border: solid #33232f;
  border-width: 0 0 2px 2px;
  background: inherit;
  transform: rotate(45deg);
}

/* centred under the guest, but never off the left edge */
.scene-name {
  position: absolute;
  bottom: 4px;
  left: 8px;
  min-width: calc(100% - v-bind(aside) * 2 * var(--u) * 1px - 16px);
  max-width: calc(100% - 16px);
  margin: 0;
  text-align: center;
  line-height: 1.5;
}

.scene-name span {
  display: inline-block;
  max-width: 100%;
  padding: 0 8px;
  border-radius: 4px;
  background: rgba(38, 28, 30, 0.8);
  color: #fff;
  font-size: 1rem;
  font-weight: 700;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  vertical-align: bottom;
}
</style>
