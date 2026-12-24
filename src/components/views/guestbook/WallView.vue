<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ApiRoute } from '@/constants/ApiRoute'
import type { GuestbookWallServerMessage } from '@/interfaces/Guestbook.model'
import { createDemo } from '@/utilities/guestbook/demo'
import { drawBackdrop, drawFrame, FONT } from '@/utilities/guestbook/render'
import { createGuestbookSocket, type SocketStatus } from '@/utilities/guestbook/socket'
import { WallModel } from '@/utilities/guestbook/wallModel'
import { floorSpots, layoutWorld, type WorldLayout, walls } from '@/utilities/guestbook/world'

const FRAME_MS = 1000 / 30
const CONTROLS_MS = 3000

const route = useRoute()
const { t, tm, rt } = useI18n()

const canvas = ref<HTMLCanvasElement | null>(null)
const status = ref<SocketStatus>('connecting')
const refused = ref(false)
const ready = ref(false)
const paused = ref(false)
const controls = ref(true)

const demo = computed(() => route.query.demo !== undefined)
const key = computed(() => route.hash.slice(1))
const problem = computed(() => {
  if (demo.value) return ''
  if (!key.value || refused.value) return t('guestbook.wall.badLink')
  if (status.value !== 'open') {
    return t(ready.value ? 'guestbook.wall.reconnecting' : 'guestbook.wall.connecting')
  }
  return ''
})

let model = new WallModel()
let layout: WorldLayout | null = null
let backdrop: HTMLCanvasElement | null = null
let size = { width: 0, height: 0 }
let ratio = 1
let frame = 0
let last = 0
let demoTimer: ReturnType<typeof setInterval> | undefined
let resizeTimer: ReturnType<typeof setTimeout> | undefined
let controlsTimer: ReturnType<typeof setTimeout> | undefined
let wakeLock: WakeLockSentinel | null = null
let gone = false

/** Chinese fonts arrive in slices, only when asked for by the characters that need them. */
function loadFonts(text: string) {
  void document.fonts?.load(`700 20px ${FONT}`, text).catch(() => {})
}

function receive(message: GuestbookWallServerMessage) {
  model.apply(message)
  if (message.type === 'snapshot') {
    ready.value = true
    loadFonts(
      [
        message.title,
        ...message.guests.map((g) => g.nickname),
        ...message.messages.map((m) => m.publicText),
      ].join(''),
    )
  } else if (message.type === 'guest_joined' || message.type === 'guest_updated') {
    loadFonts(message.guest.nickname)
  } else if (message.type === 'message_added') {
    loadFonts(message.message.publicText)
  }
  paused.value = model.state.isPaused
  // a snapshot may be the first one for a new model (the link changed), which needs the layout too
  if (layout && (message.type === 'snapshot' || layout.cells.length !== model.state.tableCount)) {
    relayout()
  }
}

const socket = createGuestbookSocket<GuestbookWallServerMessage>({
  path: ApiRoute.GUESTBOOK.WS_WALL,
  auth: () => ({ type: 'auth', key: key.value }),
  onMessage: receive,
  onStatus: (s) => (status.value = s),
  onRefused: () => (refused.value = true),
})

function relayout() {
  const el = canvas.value
  if (!el) return
  size = { width: el.clientWidth, height: el.clientHeight }
  ratio = Math.min(window.devicePixelRatio || 1, 2)
  el.width = Math.round(size.width * ratio)
  el.height = Math.round(size.height * ratio)
  layout = layoutWorld(model.state.tableCount, size.width, size.height)
  // as high as an avatar may stand with its head still off the stage
  model.setFloor(floorSpots(layout), (23 * layout.scale) / layout.floor.height, walls(layout))
  // the still parts are drawn once per size
  backdrop = document.createElement('canvas')
  backdrop.width = el.width
  backdrop.height = el.height
  const ctx = backdrop.getContext('2d')
  if (!ctx) return
  ctx.scale(ratio, ratio)
  drawBackdrop(ctx, layout, size.width, size.height)
}

/** The scenery is repainted once a dragged window settles; until then the canvas just stretches. */
function onResize() {
  clearTimeout(resizeTimer)
  resizeTimer = setTimeout(relayout, 150)
}

function loop(now: number) {
  frame = requestAnimationFrame(loop)
  const elapsed = now - last
  if (elapsed < FRAME_MS - 2) return
  last = now
  const ctx = canvas.value?.getContext('2d')
  if (!ctx || !layout || !backdrop) return
  // a hidden tab stops the loop; do not let the first frame back skip every bubble
  model.tick(Math.min(elapsed, 250))
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(backdrop, 0, 0)
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.imageSmoothingEnabled = false
  drawFrame(ctx, model, layout, size, now, {
    entrance: t('guestbook.entrance'),
    hi: t('guestbook.wall.hi'),
  })
}

function start() {
  socket.close()
  clearInterval(demoTimer)
  model = new WallModel()
  refused.value = false
  ready.value = false
  if (demo.value) {
    const list = (path: string) => (tm(path) as string[]).map((entry) => rt(entry))
    const tables = Number(route.query.tables) || 12
    const count = Math.min(50, Math.max(1, Math.round(tables)))
    const guests = Number(route.query.guests)
    const party = createDemo(
      {
        title: t('guestbook.demo.title'),
        names: list('guestbook.demo.names'),
        messages: list('guestbook.demo.messages'),
      },
      count,
      Math.random,
      guests > 0 ? Math.min(500, Math.round(guests)) : undefined,
    )
    status.value = 'open'
    receive(party.snapshot)
    demoTimer = setInterval(() => receive(party.next()), 700)
  } else if (key.value) {
    socket.connect()
  }
}

async function keepAwake() {
  if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
  try {
    wakeLock = await navigator.wakeLock.request('screen')
  } catch {
    // low battery or not allowed: the organiser can turn off sleep in the system settings
  }
}

function showControls() {
  controls.value = true
  clearTimeout(controlsTimer)
  controlsTimer = setTimeout(() => (controls.value = false), CONTROLS_MS)
}

function toggleFullscreen() {
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
  void change?.catch(() => {})
}

watch(() => [route.hash, route.query.demo, route.query.tables, route.query.guests], start)

onMounted(async () => {
  window.addEventListener('resize', onResize)
  document.addEventListener('visibilitychange', keepAwake)
  void keepAwake()
  showControls()
  start()
  await document.fonts?.ready
  if (gone) return
  relayout()
  frame = requestAnimationFrame(loop)
})

onUnmounted(() => {
  gone = true
  window.removeEventListener('resize', onResize)
  document.removeEventListener('visibilitychange', keepAwake)
  cancelAnimationFrame(frame)
  clearInterval(demoTimer)
  clearTimeout(resizeTimer)
  clearTimeout(controlsTimer)
  socket.close()
  void wakeLock?.release().catch(() => {})
})
</script>

<template>
  <div class="wall" :class="{ 'wall--idle': !controls }" @pointermove="showControls">
    <canvas ref="canvas" class="wall-canvas" role="img" :aria-label="t('guestbook.name')" />
    <p
      v-if="problem"
      class="wall-problem"
      :class="{ 'wall-problem--small': ready && !refused }"
      role="status"
    >
      {{ problem }}
    </p>
    <p v-if="paused" class="wall-paused" role="status">{{ t('guestbook.wall.paused') }}</p>
    <button type="button" class="wall-full" @click="toggleFullscreen">
      {{ t('guestbook.wall.fullscreen') }}
    </button>
  </div>
</template>

<style scoped>
.wall {
  position: fixed;
  inset: 0;
  background: #161426;
  overflow: hidden;
}

.wall--idle {
  cursor: none;
}

.wall-canvas {
  display: block;
  width: 100%;
  height: 100%;
}

.wall-problem,
.wall-paused,
.wall-full {
  position: absolute;
  margin: 0;
  padding: 12px 16px;
  border-radius: var(--radius-sm);
  background: rgba(10, 8, 20, 0.82);
  color: #fbefe3;
  font-weight: 700;
}

.wall-problem {
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  max-width: 80vw;
  text-align: center;
}

/* a short drop-out must not cover the party */
.wall-problem--small {
  top: auto;
  bottom: 16px;
  left: 16px;
  transform: none;
  font-size: 0.8rem;
}

.wall-paused {
  top: 16px;
  left: 16px;
  font-size: 0.8rem;
  opacity: 0.6;
}

.wall-full {
  right: 16px;
  bottom: 16px;
  min-height: 44px;
  border: 0;
  cursor: pointer;
  font-family: inherit;
  transition: opacity 0.4s;
}

.wall--idle .wall-full:not(:focus-visible) {
  opacity: 0;
}
</style>
