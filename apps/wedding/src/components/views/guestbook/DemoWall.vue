<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { drawBackdrop, drawFrame, FONT, type FrameLabels } from '@/utilities/guestbook/render'
import { TRY_DRAW, TRY_HEIGHT, TRY_TABLES, type TryParty } from '@/utilities/guestbook/tryParty'
import {
  aisle,
  floorSpots,
  frontRow,
  layoutWorld,
  walls,
  type WorldLayout,
} from '@/utilities/guestbook/world'

/**
 * The demo's big screen: the real wall's drawing in a box of the page. Unlike the wall it has no
 * toolbar, keys, wake lock or connection, and it rests while `running` is false.
 */
const FRAME_MS = 1000 / 30

const props = defineProps<{ party: TryParty; running: boolean }>()
const { t } = useI18n()

const canvas = ref<HTMLCanvasElement | null>(null)
let layout: WorldLayout | null = null
let backdrop: HTMLCanvasElement | null = null
/** Canvas pixels to one pixel of the drawing, which is always `TRY_HEIGHT` tall. */
let zoom = 1
let size = { width: 0, height: TRY_HEIGHT }
let frame = 0
let last = 0
let observer: ResizeObserver | undefined
let resizeTimer: ReturnType<typeof setTimeout> | undefined
let gone = false

/** Chinese fonts arrive in slices, only when asked for by the characters that need them. */
function loadFonts(text: string) {
  void document.fonts?.load(`700 20px ${FONT}`, text).catch(() => {})
}

function relayout() {
  const el = canvas.value
  if (!el?.clientWidth || !el.clientHeight) return
  // at least 2, so that a screen with no dense pixels still draws the shrunken art cleanly
  const ratio = Math.min(3, Math.max(2, window.devicePixelRatio || 1))
  el.width = Math.round(el.clientWidth * ratio)
  el.height = Math.round(el.clientHeight * ratio)
  zoom = el.height / TRY_HEIGHT
  size = { width: el.width / zoom, height: TRY_HEIGHT }
  layout = layoutWorld(TRY_TABLES, size.width, size.height)
  props.party.model.setFloor(floorSpots(layout), frontRow(layout), walls(layout), aisle(layout))
  // the still parts are drawn once per size
  backdrop = document.createElement('canvas')
  backdrop.width = el.width
  backdrop.height = el.height
  const ctx = backdrop.getContext('2d')
  if (!ctx) return
  ctx.scale(zoom, zoom)
  drawBackdrop(ctx, layout, size.width, size.height)
  draw(performance.now())
}

function draw(now: number) {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx || !layout || !backdrop) return
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(backdrop, 0, 0)
  ctx.setTransform(zoom, 0, 0, zoom, 0, 0)
  ctx.imageSmoothingEnabled = false
  const labels: FrameLabels = {
    welcome: t('guestbook.wall.welcome'),
    hi: t('guestbook.wall.hi'),
    say: (key, params) => t(`guestbook.wall.banner.${key}`, params ?? {}),
  }
  drawFrame(ctx, props.party.model, layout, size, now, labels, TRY_DRAW)
}

function loop(now: number) {
  frame = requestAnimationFrame(loop)
  const elapsed = now - last
  if (elapsed < FRAME_MS - 2 || !layout) return
  last = now
  // a hidden tab stops the loop; do not let the first frame back skip every bubble
  props.party.tick(Math.min(elapsed, 250))
  draw(now)
}

function run(on: boolean) {
  cancelAnimationFrame(frame)
  if (!on) return
  last = performance.now()
  frame = requestAnimationFrame(loop)
}

watch(() => props.running, run)
watch(
  () => props.party.controls.me?.messages.map((m) => m.publicText).join(''),
  (text) => text && loadFonts(text),
)

onMounted(async () => {
  loadFonts(props.party.words.join(''))
  await document.fonts?.ready
  if (gone || !canvas.value) return
  // a dragged window is repainted once it settles; until then the canvas just stretches
  observer = new ResizeObserver(() => {
    clearTimeout(resizeTimer)
    resizeTimer = setTimeout(relayout, 150)
  })
  observer.observe(canvas.value)
  relayout()
  run(props.running)
})

onUnmounted(() => {
  gone = true
  cancelAnimationFrame(frame)
  clearTimeout(resizeTimer)
  observer?.disconnect()
})
</script>

<template>
  <canvas
    ref="canvas"
    class="demo-wall"
    role="img"
    :aria-label="t('guestbook.landing.try.screen')"
  />
</template>

<style scoped>
.demo-wall {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
