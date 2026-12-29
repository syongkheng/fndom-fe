<script lang="ts">
/** A phone that could not keep up stays on its plain picture until the page is opened again. */
let tooSlow = false
</script>

<script setup lang="ts">
/**
 * The big screen on a guest's phone: a close-up that follows their character, or, at a tap, the whole
 * of it. It says through `live` whether it has a picture to show; whoever holds it shows the plain one
 * otherwise. Loaded on its own, after the controls.
 */
import { onBeforeUnmount, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { RoomFarewell, RoomMessage } from '@/interfaces/Guestbook.model'
import { useGuestControls } from '@/stores/guestControls'
import { prefersStill } from '@/utilities/guestbook/ambient'
import { closeZoom, coupleBox, createCamera, wholeView } from '@/utilities/guestbook/camera'
import { departure } from '@/utilities/guestbook/farewell'
import { MirrorModel } from '@/utilities/guestbook/mirror'
import { cakeAt, cakeStop, coupleNow } from '@/utilities/guestbook/moments'
import { drawPhone } from '@/utilities/guestbook/phoneView'
import { feet, FONT, marksOf, paintBackdrop } from '@/utilities/guestbook/render'
import { SCENE_VERSION } from '@/utilities/guestbook/scene'
import { PERSON } from '@/utilities/guestbook/sprite'
import {
  crowdScale,
  layoutWorld,
  pixel,
  wayOut,
  type WorldLayout,
} from '@/utilities/guestbook/world'

/** About 20 pictures a second. */
const FRAME_MS = 1000 / 20
/** Without a word from the screen for this long, there is no picture; and it is asked for again. */
const SILENT_MS = 12_000
/** With less motion: how often it is drawn again while something on it is still running out. */
const STILL_MS = 250
/** Drawing that takes longer than this, over this many pictures, is more than the phone can do. */
const SLOW_MS = 40
const SLOW_FRAMES = 40
/** How much taller than them the camera takes a guest to be. */
const HEADROOM = 1.4

/** `farewell` is null while there is no picture to tell from. */
const emit = defineEmits<{
  live: [on: boolean]
  farewell: [seen: RoomFarewell | null]
  held: [on: boolean]
}>()
const whole = defineModel<boolean>('whole', { default: false })
const { t } = useI18n()
const store = useGuestControls()

const canvas = ref<HTMLCanvasElement | null>(null)
const still = prefersStill()
const model = new MirrorModel()
const camera = createCamera()
let layout: WorldLayout | null = null
let backdrop: HTMLCanvasElement | null = null
/** What the layout was made for. */
let laidOut = ''
/** The whole picture has arrived, and the screen has not since gone quiet. */
let got = false
let live = false
let size = { width: 0, height: 0 }
let ratio = 1
let frame = 0
let last = 0
let observer: ResizeObserver | undefined
let silence: ReturnType<typeof setTimeout> | undefined
let settle: ReturnType<typeof setTimeout> | undefined
let spent: number[] = []
let stop = () => {}

const ownId = () => store.me?.guest.id ?? 0
const showing = () => !tooSlow && document.visibilityState === 'visible'

let farewell: RoomFarewell | null = null
function tellFarewell(seen: RoomFarewell | null) {
  if (seen === farewell) return
  farewell = seen
  emit('farewell', seen)
}

/** The whole screen is shown whatever is tapped. */
const forced = ref(false)
function tellHeld(on: boolean) {
  if (on === forced.value) return
  forced.value = on
  emit('held', on)
}

/** As on the big screen, which is taken to walk them out rather than fade them. */
function farewellNow(shown: WorldLayout): RoomFarewell {
  const { director } = model
  if (director.moment !== 'farewell') return 'none'
  const actor = model.placed(ownId()) ? model.actors.get(ownId()) : undefined
  if (!actor) return 'out'
  const place = model.target(actor)
  const gone = departure(ownId(), place, director.elapsed, wayOut(shown), false) === 'gone'
  return gone ? 'out' : 'in'
}

function setLive(on: boolean) {
  if (on === live) return
  live = on
  if (!on) {
    tellFarewell(null)
    tellHeld(false)
  }
  emit('live', on)
  run()
}

/** Lays the wall's room out again, as the wall does, when its size or number of tables has changed. */
function fit() {
  const tables = store.me?.event.tableCount
  if (!model.size || tables === undefined) return
  const [width, height] = model.size
  const key = `${tables} ${width} ${height}`
  if (key === laidOut) return
  laidOut = key
  layout = layoutWorld(tables, width, height)
  backdrop = paintBackdrop(layout, width, height)
  camera.reset()
}

/** Still waiting on the screen: ask again, which also has the server look for another. */
function listenForSilence() {
  clearTimeout(silence)
  silence = setTimeout(() => {
    got = false
    setLive(false)
    ask(true)
  }, SILENT_MS)
}

function ask(on: boolean) {
  clearTimeout(silence)
  store.room?.watch(on)
  if (on) listenForSilence()
}

function receive(message: RoomMessage) {
  if (!showing()) return
  if (message.type === 'room_off') {
    got = false
    return setLive(false)
  }
  // what has passed is taken off what was here, not off what has just arrived
  advance(performance.now())
  if (message.type === 'room_guest') model.upsert(message.guest)
  else if (message.type === 'room_gone') model.remove(message.guestId)
  else {
    listenForSilence()
    // a screen of another version lays the room out differently
    if (message.v !== SCENE_VERSION) {
      got = false
      return setLive(false)
    }
    if (message.full) got = true
    if (!got) return
    model.receive(message, still)
    fit()
  }
  setLive(got && !!layout && !!backdrop)
  if (still) redraw()
}

/** A wave, a hop, a moment, the lights or a note that has yet to run out. */
function busy() {
  const { director, actors, bubbles, state } = model
  if (director.moment || director.dusk !== Number(director.dark)) return true
  if (!state.isPaused && bubbles.visible.length) return true
  return [...actors.values()].some((actor) => actor.hiRemaining > 0 || actor.hopRemaining > 0)
}

/** With less motion: drawn when something arrives, and again while anything is still running out. */
function redraw() {
  clearTimeout(settle)
  step(performance.now())
  if (live && busy() && showing()) settle = setTimeout(redraw, STILL_MS)
}

/** Draws now, however it is being drawn. */
const draw = () => (still ? redraw() : step(performance.now()))

function relayout() {
  const el = canvas.value
  if (!el?.clientWidth || !el.clientHeight) return
  size = { width: el.clientWidth, height: el.clientHeight }
  ratio = Math.min(window.devicePixelRatio || 1, 2)
  el.width = Math.round(size.width * ratio)
  el.height = Math.round(size.height * ratio)
  camera.reset()
  draw()
}

/** To watch the room say goodbye, their own guest included, and for as long as that guest is not in it. */
const held = () => model.director.moment === 'farewell' || !model.present(ownId())
/** The whole screen is shown: as asked, or because there is nothing closer to show. */
const wide = () => whole.value || held()

function view(world: { width: number; height: number }, shown: WorldLayout) {
  if (wide()) {
    camera.reset()
    return wholeView(size, world)
  }
  const { director } = model
  const u = pixel(shown)
  const stage = marksOf(shown)
  const sprite = crowdScale(shown, model.actors.size)
  const couple = coupleBox(coupleNow(director, stage, still), u)
  // the cake or the champagne the couple are at
  const prop =
    director.moment === 'cake'
      ? cakeAt(director, stage, still)
      : director.moment === 'toast'
        ? stage.tower
        : null
  const at = director.moment === 'cake' && still ? cakeStop(stage) : prop
  const also = at
    ? { x: (at.x - 18) * u, y: (at.y - 50) * u, width: 36 * u, height: 50 * u }
    : undefined
  const actor = model.placed(ownId()) ? model.actors.get(ownId()) : undefined
  let own = null
  if (actor) {
    const { x, y } = feet(actor, shown)
    const [half, tall] = [PERSON.half * sprite, PERSON.tall * sprite]
    // with room over their head, for the arrow or what they have just said
    own = { x: x - half, y: y - tall * HEADROOM, width: half * 2, height: tall * HEADROOM }
  }
  const zoom = closeZoom(size, sprite, u)
  return camera.look({
    view: size,
    world,
    zoom,
    couple,
    moment: director.moment,
    also,
    own,
    still,
  })
}

/** Moves the room on to `now`. */
function advance(now: number) {
  const event = store.me?.event
  if (event) {
    model.state.title = event.title
    model.state.isPaused = event.isPaused
  }
  const passed = last ? now - last : 0
  // with less motion nothing runs between drawings, so all the time since the last one has passed
  model.tick(still ? passed : Math.min(passed, 250))
  last = now
}

/** Moves the room on to `now` and draws it. */
function step(now: number) {
  const ctx = canvas.value?.getContext('2d')
  if (!ctx || !store.me || !live || !layout || !backdrop || !size.width) return
  advance(now)
  tellFarewell(farewellNow(layout))
  tellHeld(held())
  const world = { width: layout.width, height: layout.height }
  const scene = {
    model,
    layout,
    world,
    view: view(world, layout),
    size,
    ownId: ownId(),
    whole: wide(),
  }
  drawPhone(ctx, scene, {
    backdrop,
    ratio,
    timeMs: still ? 0 : now,
    labels: {
      welcome: t('guestbook.wall.welcome'),
      hi: t('guestbook.wall.hi'),
      say: (key, params) => t(`guestbook.wall.banner.${key}`, params ?? {}),
    },
    present: (guestId) => model.placed(guestId),
  })
}

function loop(now: number) {
  frame = requestAnimationFrame(loop)
  if (now - last < FRAME_MS - 2) return
  const started = performance.now()
  step(now)
  spent.push(performance.now() - started)
  if (spent.length < SLOW_FRAMES) return
  const average = spent.reduce((sum, ms) => sum + ms, 0) / spent.length
  spent = []
  if (average <= SLOW_MS) return
  tooSlow = true
  ask(false)
  setLive(false)
}

function run() {
  cancelAnimationFrame(frame)
  last = 0
  if (live && !still && document.visibilityState === 'visible') frame = requestAnimationFrame(loop)
}

function onVisible() {
  if (tooSlow) return
  ask(showing())
  run()
}

/** A browser that cannot draw is not sent anything. */
const canDraw = () => !!canvas.value?.getContext('2d')

onMounted(() => {
  if (tooSlow || !store.room || !canDraw()) return
  stop = store.room.listen(receive)
  document.addEventListener('visibilitychange', onVisible)
  observer = new ResizeObserver(relayout)
  observer.observe(canvas.value!)
  relayout()
  // the names are drawn with the wall's fonts, fetched only as they are asked for
  void document.fonts?.load(`700 14px ${FONT}`, store.me?.guest.nickname).catch(() => {})
  if (showing()) ask(true)
})

// gone with the picture, while it can still be said
onBeforeUnmount(() => tellFarewell(null))

watch(whole, draw)
watch(
  () => [store.me?.event.tableCount, store.me?.event.isPaused],
  () => {
    fit()
    if (still) redraw()
  },
)

onUnmounted(() => {
  cancelAnimationFrame(frame)
  clearTimeout(silence)
  clearTimeout(settle)
  observer?.disconnect()
  document.removeEventListener('visibilitychange', onVisible)
  stop()
  store.room?.watch(false)
})
</script>

<template>
  <button
    type="button"
    class="room-view"
    :aria-label="t(`guestbook.controller.room.${whole ? 'close' : 'whole'}`)"
    :aria-pressed="forced || whole"
    :aria-disabled="forced || undefined"
    @click="forced || (whole = !whole)"
  >
    <canvas ref="canvas" aria-hidden="true" />
  </button>
</template>

<style scoped>
.room-view {
  display: block;
  position: relative;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: #161426;
  cursor: pointer;
  touch-action: manipulation;
}

.room-view[aria-disabled='true'] {
  cursor: default;
}

.room-view:focus-visible {
  outline: 3px solid var(--color-primary);
  outline-offset: -3px;
}

/* out of the flow, so that its own size never decides the button's */
canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>
