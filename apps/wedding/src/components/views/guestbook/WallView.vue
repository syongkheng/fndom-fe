<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { ApiRoute } from '@shared/constants/ApiRoute'
import { StorageKey, StorageUtils } from '@shared/utilities/StorageUtils'
import { MOMENTS, needsCouple } from '@/constants/Guestbook'
import type {
  GuestbookCue,
  GuestbookMoment,
  GuestbookPlayedCue,
  GuestbookStage,
  GuestbookWallServerMessage,
} from '@/interfaces/Guestbook.model'
import { createDemo } from '@/utilities/guestbook/demo'
import { drawBackdrop, drawFrame, FONT } from '@/utilities/guestbook/render'
import type { WallSource } from '@/utilities/guestbook/replay'
import { createSceneReporter, REPORT_MS, SCENE_VERSION } from '@/utilities/guestbook/scene'
import { createGuestbookSocket, type SocketStatus } from '@/utilities/guestbook/socket'
import { WallModel } from '@/utilities/guestbook/wallModel'
import {
  aisle,
  floorSpots,
  frontRow,
  layoutWorld,
  type WorldLayout,
  walls,
} from '@/utilities/guestbook/world'

const FRAME_MS = 1000 / 30
const CONTROLS_MS = 3000
/** With more than this still waiting to leave, the next report is left for later. */
const REPORT_BACKLOG = 32 * 1024
/** For a screen that stays cut off: the latest, and no more than the server takes at once. */
const UNTOLD_MAX = 60

/** What the screen can be told by hand: a moment, the lights, the whole day, or enough. */
type Command = GuestbookCue | 'all'
/** The bar's two rows, each with its keys: the day in order, then the screen's own controls. */
const ROWS: { command: Command; key: string }[][] = [
  // the number keys go as far as nine
  // and G for the goodbye: F is what a hand reaches for to fill the screen
  MOMENTS.map((command, i) => ({ command, key: command === 'farewell' ? 'G' : String(i + 1) })),
  [
    { command: 'lights', key: '0' },
    { command: 'all', key: 'P' },
    { command: 'stop', key: 'S' },
  ],
]
const COMMANDS = ROWS.flat()
const ALSO: Record<string, Command> = { l: 'lights', escape: 'stop' }

/** Where the screen is told from instead of the server, for a replay; its bar is the `bar` slot. */
const props = defineProps<{ source?: WallSource }>()
const route = useRoute()
const { t, tm, rt } = useI18n()

const canvas = ref<HTMLCanvasElement | null>(null)
const status = ref<SocketStatus>('connecting')
const refused = ref(false)
const ready = ref(false)
const paused = ref(false)
/** The buttons kept off the wall, pointer or no pointer, until H: remembered on this screen. */
const barOff = ref(StorageUtils.get<boolean>(StorageKey.GUESTBOOK_BAR_OFF) === true)
// a replay is worked from its bar, so it is never kept off there
const controls = ref(!barOff.value || !!props.source)
const playing = ref<GuestbookMoment | null>(null)
const evening = ref(false)
/** The couple are not on the stage: what needs them there waits for the march-in. */
const away = ref(true)
/** Whether guests' phones may show the room: the organiser's switch for the day, remembered. */
const showRoom = ref(StorageUtils.get<boolean>(StorageKey.GUESTBOOK_ROOM) !== false)
/** False when phones are following another screen. */
const followed = ref(true)

const demo = computed(() => route.query.demo !== undefined)
const key = computed(() => route.hash.slice(1))
const problem = computed(() => {
  if (demo.value || props.source) return ''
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
/** Asked by the server, on this connection, to say where everyone is. Silent until then. */
let asked = false
let reportTimer: ReturnType<typeof setInterval> | undefined
const reporter = createSceneReporter()
/** Sent on every connection of this page, so that it can take the lead back after a drop. */
const screenId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
/** Played here and not yet known to have reached the server, which keeps it all for the replay. */
let untold: {
  id: number
  cue: GuestbookPlayedCue
  catcher?: number
  at: number
  /** On its way on this connection, and not yet acknowledged. */
  sent?: boolean
}[] = []
/** Numbers this page's reports, so that the server knows one sent again. */
let reports = 0
/** The server answers each report: see `tell`. */
let acks = false
/** The server has sent the picture on this connection, so it is listening. */
let listening = false
/** The connection dropped, and the picture has not come again since. */
let lost = false
/** The director as last looked at, to tell what it has played since. */
let seen = { serial: 0, stops: 0, resets: 0, evening: false }
/** When the stage was last changed here, by whatever means. */
let actedAt = -Infinity
/** The stage as the server was last told it, on this connection: it turns down what must wait. */
let told: GuestbookStage | null = null

/** Chinese fonts arrive in slices, only when asked for by the characters that need them. */
function loadFonts(text: string) {
  void document.fonts?.load(`700 20px ${FONT}`, text).catch(() => {})
}

function receive(message: GuestbookWallServerMessage) {
  if (message.type === 'report') return reportWhenAsked(message.on, message.lead)
  if (message.type === 'ack') {
    untold = untold.filter((report) => report.id !== message.id)
    return
  }
  // a screen out of sight all night has not moved to the new day, which what comes now belongs to
  if (!props.source) model.turnOver()
  model.apply(message)
  if (message.type === 'snapshot') {
    ready.value = true
    listening = true
    acks = !!message.acks
    // back after a drop: whatever has happened since this screen last did something. Not since the
    // drop was noticed, for a link can be dead long before that, and nothing older, which would undo
    // what was pressed into it
    if (lost && message.recent) {
      const now = Date.now()
      model.restore(message.recent, now, now - actedAt, message.newcomers)
    }
    lost = false
    tell()
    // said again now: the server drops a flick made while this snapshot was on its way
    saySwitch()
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
  sync()
  // a snapshot may be the first one for a new model (the link changed), which needs the layout too
  if (layout && (message.type === 'snapshot' || layout.cells.length !== model.state.tableCount)) {
    relayout()
  }
}

const socket = createGuestbookSocket<GuestbookWallServerMessage>({
  path: ApiRoute.GUESTBOOK.WS_WALL,
  auth: () => ({
    type: 'auth',
    key: key.value,
    screen: screenId,
    ...(!showRoom.value && { off: true }),
  }),
  onMessage: receive,
  onStatus: (s) => {
    status.value = s
    if (s === 'open') return
    if (listening) lost = true
    asked = false
    followed.value = true
    listening = false
    told = null
    // whether it arrived is not known: it goes again, and the server keeps one of them
    for (const report of untold) report.sent = false
  },
  onRefused: () => (refused.value = true),
})

function saySwitch() {
  socket.send({ type: 'scene', v: SCENE_VERSION, off: !showRoom.value })
}

function reportWhenAsked(on: boolean, lead = true) {
  asked = on
  followed.value = lead
  reporter.reset()
}

/** Apart from the drawing, and never able to stop it. */
function report() {
  if (!asked || !showRoom.value || !layout || socket.bufferedAmount > REPORT_BACKLOG) return
  try {
    const frame = reporter.next(model, [layout.width, layout.height], performance.now())
    if (frame && socket.send(frame)) reporter.commit()
  } catch (error) {
    console.error('Could not report the room', error)
  }
}

function toggleRoom(event: MouseEvent) {
  release(event)
  if (event.detail && revealing) return
  showRoom.value = !showRoom.value
  StorageUtils.set(StorageKey.GUESTBOOK_ROOM, showRoom.value)
  reporter.reset()
  saySwitch()
}

function relayout() {
  const el = canvas.value
  if (!el) return
  size = { width: el.clientWidth, height: el.clientHeight }
  ratio = Math.min(window.devicePixelRatio || 1, 2)
  el.width = Math.round(size.width * ratio)
  el.height = Math.round(size.height * ratio)
  layout = layoutWorld(model.state.tableCount, size.width, size.height)
  model.setFloor(floorSpots(layout), frontRow(layout), walls(layout), aisle(layout))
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

/** A new model, told from the start of the day again: a replay taken back. The screen stays. */
function renew() {
  model = new WallModel(Math.random, true, 'away')
  props.source!.start(model, receive)
}

function loop(now: number) {
  frame = requestAnimationFrame(loop)
  const elapsed = now - last
  if (elapsed < FRAME_MS - 2) return
  last = now
  const ctx = canvas.value?.getContext('2d')
  if (!ctx || !layout || !backdrop) return
  // a hidden tab stops the loop; do not let the first frame back skip every bubble
  const passed = Math.min(elapsed, 250)
  // a replay keeps its own time, and moves the model on itself
  let time = now
  if (props.source) time = props.source.advance(passed, renew)
  else {
    model.turnOver()
    model.tick(passed)
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.drawImage(backdrop, 0, 0)
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.imageSmoothingEnabled = false
  sync()
  drawFrame(ctx, model, layout, size, time, {
    welcome: t('guestbook.wall.welcome'),
    hi: t('guestbook.wall.hi'),
    say: (key, params) => t(`guestbook.wall.banner.${key}`, params ?? {}),
  })
}

/** What the buttons and the screen reader say about the model, which is not reactive itself. */
function sync() {
  playing.value = model.director.moment
  evening.value = model.director.evening
  away.value = model.director.stage !== 'here'
  tellStage()
  record()
}

function tellStage() {
  if (demo.value || props.source || !listening) return
  const { stage } = model.director
  if (stage !== told && socket.send({ type: 'stage', stage })) told = stage
}

/** Whatever it was asked by, what the director has done since last time is noted. */
function record() {
  const { serial, stops, resets, evening, moment, catcher } = model.director
  if (serial !== seen.serial || stops !== seen.stops || resets !== seen.resets) actedAt = Date.now()
  if (resets !== seen.resets) note('reset')
  if (serial !== seen.serial && moment) note(moment, catcher)
  if (stops !== seen.stops) note('stop')
  if (evening !== seen.evening) note(evening ? 'lights_on' : 'lights_off')
  seen = { serial, stops, resets, evening }
}

function note(cue: GuestbookPlayedCue, catcher: number | null = null) {
  // nothing of a demo, or of a replay, is kept
  if (demo.value || props.source) return
  untold.push({ id: ++reports, cue, ...(catcher !== null && { catcher }), at: Date.now() })
  if (untold.length > UNTOLD_MAX) untold.shift()
  tell()
}

/**
 * Sends what has not gone on this connection, each with how long ago it was. A report is kept until the
 * server has acknowledged it, for a link can be dead long before anyone knows.
 */
function tell() {
  if (!listening) return
  for (const report of untold) {
    if (report.sent) continue
    const { at, sent: _, ...played } = report
    if (!socket.send({ type: 'played', ...played, ago: Math.max(0, Date.now() - at) })) break
    report.sent = true
  }
  // a server of the earlier kind says nothing back: once sent is sent
  if (!acks) untold = untold.filter((report) => !report.sent)
}

/**
 * Picked here at the screen: no other screen plays it now. The server keeps it for the day, whichever screen it
 * was picked at (see `record`), and another can take it up when it reconnects or is reloaded. False where it
 * has to wait for the march-in.
 */
function run(command: Command): boolean {
  const { director } = model
  const { moment, waiting } = director
  let taken = true
  if (command === 'all') model.playAll()
  else taken = model.press(command)
  const dropped = !!waiting && director.waiting !== waiting && director.moment !== waiting
  if (dropped || (moment === 'farewell' && director.moment !== 'farewell')) hush()
  sync()
  return taken
}

/**
 * Guests' phones hear from the server of what the couple pick, which cannot know that the screen has
 * dropped one still to come, or cut a goodbye short.
 */
function hush() {
  if (!demo.value && !props.source && listening) socket.send({ type: 'hush' })
}

/** A tap that brought the hidden bar up: nobody meant whichever button turned out to be under it. */
let revealing = false
/** For the buttons of the `bar` slot: whether a click was meant for the one it landed on. */
function meant(event: MouseEvent): boolean {
  release(event)
  return !(event.detail && revealing)
}

function onPointerDown() {
  revealing = !controls.value
  showControls()
}

/** A click must not leave the bar held open over the wall; keyboard focus keeps it. */
function release(event: MouseEvent) {
  if (event.detail) (event.currentTarget as HTMLElement).blur()
}

function press(event: MouseEvent, command: Command) {
  release(event)
  if (event.detail && revealing) return
  // refused: the bar stays, with the reason on it
  if (!run(command)) return
  // the bar lies over the couple's way in, so it goes at once when a moment is picked by hand
  if (event.detail && command !== 'lights' && command !== 'stop') hideControls()
}

function onFullscreen(event: MouseEvent) {
  release(event)
  if (event.detail && revealing) return
  toggleFullscreen()
}

function onKey(event: KeyboardEvent) {
  // nothing to be played by hand over a replay
  if (props.source) return showControls()
  const pressed = event.key.toLowerCase()
  if (pressed === 'h' && !event.metaKey && !event.ctrlKey && !event.altKey) {
    if (!event.repeat) toggleBar()
    return
  }
  const command =
    event.metaKey || event.ctrlKey || event.altKey
      ? undefined
      : (ALSO[pressed] ?? COMMANDS.find(({ key }) => key.toLowerCase() === pressed)?.command)
  // a shortcut plays without bringing the bar up over the wall; any other key brings it, and so does
  // one that has to wait, to say why
  if (!command || (!event.repeat && !run(command))) showControls()
}

function start() {
  socket.close()
  asked = false
  followed.value = true
  clearInterval(demoTimer)
  model = new WallModel(Math.random, !!props.source, 'away')
  refused.value = false
  ready.value = false
  listening = false
  lost = false
  told = null
  untold = []
  acks = false
  seen = { serial: 0, stops: 0, resets: 0, evening: false }
  actedAt = -Infinity
  if (props.source) {
    props.source.start(model, receive)
  } else if (demo.value) {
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
    // ?demo&show plays the whole day; ?demo&show=cake plays one moment of it, march-in or not
    const show = route.query.show
    if (show !== undefined) {
      const command = COMMANDS.find(({ command }) => command === show)?.command ?? 'all'
      if (command === 'all') model.playAll()
      else model.play(command)
      sync()
    }
    demoTimer = setInterval(() => {
      // the party is over once the goodbyes begin, until the stage is reset
      const { moment, stage } = model.director
      if (moment !== 'farewell' && stage !== 'gone') receive(party.next())
    }, 700)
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

/** Something in the bar is held: it stays up, however still. */
let held = false
function hold(on: boolean) {
  held = on
  showControls()
}

function toggleBar() {
  barOff.value = !barOff.value
  StorageUtils.set(StorageKey.GUESTBOOK_BAR_OFF, barOff.value)
  if (!barOff.value)
    return showControls()
    // a button left with keyboard focus would hold the bar up
  ;(document.activeElement as HTMLElement | null)?.blur()
  hideControls()
}

function onToggleBar(event: MouseEvent) {
  release(event)
  if (event.detail && revealing) return
  toggleBar()
}

function showControls() {
  if (barOff.value && !props.source) return
  controls.value = true
  clearTimeout(controlsTimer)
  if (!held) controlsTimer = setTimeout(hideControls, CONTROLS_MS)
}

function hideControls() {
  clearTimeout(controlsTimer)
  controls.value = false
}

function toggleFullscreen() {
  const change = document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen()
  void change?.catch(() => {})
}

watch(
  () => [route.hash, route.query.demo, route.query.tables, route.query.guests, route.query.show],
  start,
)

onMounted(async () => {
  window.addEventListener('resize', onResize)
  window.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', keepAwake)
  void keepAwake()
  showControls()
  start()
  reportTimer = setInterval(report, REPORT_MS)
  await document.fonts?.ready
  if (gone) return
  relayout()
  frame = requestAnimationFrame(loop)
})

onUnmounted(() => {
  gone = true
  window.removeEventListener('resize', onResize)
  window.removeEventListener('keydown', onKey)
  document.removeEventListener('visibilitychange', keepAwake)
  cancelAnimationFrame(frame)
  clearInterval(demoTimer)
  clearInterval(reportTimer)
  clearTimeout(resizeTimer)
  clearTimeout(controlsTimer)
  socket.close()
  void wakeLock?.release().catch(() => {})
})
</script>

<template>
  <div
    class="wall"
    :class="{ 'wall--idle': !controls, 'wall--aside': $slots.side }"
    @pointermove="showControls"
    @pointerdown="onPointerDown"
  >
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
    <p class="sr-only" aria-live="polite">
      {{ playing ? t(`guestbook.moments.name.${playing}`) : '' }}
    </p>
    <div
      class="wall-bar"
      role="toolbar"
      :aria-label="t(source ? 'guestbook.replay.controls' : 'guestbook.moments.heading')"
    >
      <slot
        v-if="source"
        name="bar"
        :meant="meant"
        :fullscreen="toggleFullscreen"
        :hold="hold"
        :hide="hideControls"
      />
      <div v-for="(row, index) in source ? [] : ROWS" :key="index" class="wall-row">
        <button
          v-for="{ command, key: shortcut } in row"
          :key="command"
          type="button"
          class="wall-cue"
          :aria-keyshortcuts="shortcut"
          :aria-current="command === playing ? 'true' : undefined"
          :aria-pressed="command === 'lights' ? evening : undefined"
          :aria-disabled="away && needsCouple(command) ? 'true' : undefined"
          @click="press($event, command)"
        >
          <kbd aria-hidden="true">{{ shortcut }}</kbd>
          {{ t(`guestbook.moments.name.${command}`) }}
        </button>
        <button
          v-if="index && !demo"
          type="button"
          class="wall-cue"
          :aria-pressed="showRoom"
          @click="toggleRoom($event)"
        >
          {{ t('guestbook.wall.phones') }}
        </button>
        <span v-if="index && !demo && showRoom && !followed" class="wall-note" role="status">
          {{ t('guestbook.wall.phonesElsewhere') }}
        </span>
        <button v-if="index" type="button" class="wall-cue" @click="onFullscreen">
          {{ t('guestbook.wall.fullscreen') }}
        </button>
        <button
          v-if="index"
          type="button"
          class="wall-cue"
          aria-keyshortcuts="H"
          :aria-pressed="barOff"
          @click="onToggleBar"
        >
          <kbd aria-hidden="true">H</kbd>
          {{ t('guestbook.wall.hideBar') }}
        </button>
        <!-- apart from the rest, and with no key: not to be had by a slip of the hand -->
        <button
          v-if="index"
          type="button"
          class="wall-cue wall-cue--apart"
          @click="press($event, 'reset')"
        >
          {{ t('guestbook.moments.name.reset') }}
        </button>
        <span v-if="!index && away" class="wall-note wall-note--line">
          {{ t('guestbook.moments.marchFirst') }}
        </span>
      </div>
    </div>
    <!-- beside the picture; scrolling or pointing there does not bring up the bar, a tap does -->
    <div
      v-if="$slots.side"
      class="wall-side"
      @pointermove.stop
      @pointerdown.stop
      @click="showControls"
    >
      <slot name="side" />
    </div>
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
.wall-paused {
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
  top: 16px;
  left: auto;
  right: 16px;
  transform: none;
  font-size: 0.8rem;
}

.wall-paused {
  top: 16px;
  left: 16px;
  font-size: 0.8rem;
  opacity: 0.6;
}

.wall-bar {
  position: absolute;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  flex-direction: column;
  gap: 8px;
  width: max-content;
  max-width: calc(100% - 32px);
  padding: 8px;
  border-radius: var(--radius-sm);
  background: rgba(10, 8, 20, 0.82);
  transition: opacity 0.4s;
}

.wall-row,
:slotted(.wall-row) {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.wall--idle .wall-bar:not(:has(:focus-visible)) {
  opacity: 0;
  pointer-events: none;
}

.wall-cue,
:slotted(.wall-cue) {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 8px 12px;
  border: 0;
  border-radius: var(--radius-sm);
  background: rgba(251, 239, 227, 0.1);
  color: #fbefe3;
  font-family: inherit;
  font-size: 0.85rem;
  font-weight: 700;
  cursor: pointer;
}

.wall-cue:hover,
:slotted(.wall-cue:hover) {
  background: rgba(251, 239, 227, 0.22);
}

.wall-cue[aria-current],
.wall-cue[aria-pressed='true'],
:slotted(.wall-cue[aria-pressed='true']) {
  background: #fbefe3;
  color: #161426;
}

/* there to be seen, with the reason beside it, but not to be had yet */
.wall-cue[aria-disabled='true'] {
  background: rgba(251, 239, 227, 0.1);
  opacity: 0.45;
  cursor: not-allowed;
}

.wall-cue--apart {
  margin-left: 24px;
  background: transparent;
  box-shadow: inset 0 0 0 1px rgba(251, 239, 227, 0.45);
}

/* beside the switch it is about, on a line of its own where the row is full */
.wall-note {
  align-self: center;
  max-width: 320px;
  color: #ffd65a;
  font-size: 0.85rem;
  line-height: 1.3;
}

/* on a line of its own, under the buttons it is about */
.wall-note--line {
  flex-basis: 100%;
  max-width: none;
  text-align: center;
}

.wall-cue kbd {
  padding: 0 4px;
  border: 1px solid currentColor;
  border-radius: 4px;
  font-family: inherit;
  font-size: 0.7rem;
  opacity: 0.7;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/*
 * With something beside it the picture is only made smaller, never laid out again: nobody in it moves, and
 * nothing more lies over the couple than before.
 */
.wall--aside .wall-canvas {
  transform: scale(0.75);
  transform-origin: left center;
}

.wall-side {
  position: absolute;
  top: 0;
  right: 0;
  bottom: 0;
  width: 25%;
  /* the screen hides its pointer with the bar; here it stays, to scroll the notes by */
  cursor: auto;
}

/* under the picture, clear of the column */
.wall--aside .wall-bar {
  /* over what is beside the picture, where on a small screen it lies across it */
  z-index: 1;
  bottom: max(2px, calc(6.25% - 46px));
  left: 37.5%;
  max-width: calc(75% - 16px);
}

/* a short screen has little room under a picture held in the middle: held to the top, it leaves twice that */
@media (orientation: landscape) and (min-width: 800px) and (max-height: 500px) {
  .wall--aside .wall-canvas {
    transform-origin: left top;
  }
}

/* upright or narrow: the picture above, the rest below it */
@media (orientation: portrait), (max-width: 799px) {
  .wall--aside .wall-canvas {
    transform: scale(0.6);
    transform-origin: center top;
  }

  .wall-side {
    top: 60%;
    left: 0;
    width: auto;
  }

  /* at the foot of the screen: over the smaller picture it would hide the couple on their way in */
  .wall--aside .wall-bar {
    bottom: 8px;
    left: 50%;
    max-width: calc(100% - 16px);
  }
}

/* with less room beside the picture or below it the bar is closer set, to stay as low as it was */
@media (orientation: portrait), (max-width: 1099px) {
  .wall--aside .wall-bar {
    gap: 4px;
    padding: 4px;
  }

  .wall--aside .wall-bar :slotted(.wall-row) {
    gap: 4px;
  }

  .wall--aside .wall-bar :slotted(.wall-cue) {
    padding: 4px 8px;
    font-size: 0.8rem;
  }
}

/* tall enough for the bar to have a place of its own at the foot, over neither the picture nor the notes */
@media (orientation: portrait) and (min-height: 700px) {
  .wall--aside {
    display: grid;
    grid-template-columns: 100%;
    grid-template-rows: 60% minmax(0, 1fr) auto;
  }

  .wall--aside .wall-canvas {
    position: absolute;
  }

  .wall--aside .wall-side {
    position: static;
    grid-row: 2;
    min-height: 0;
    /* clear of the replay's line, which is touched from a little above the bar */
    margin-bottom: 4px;
  }

  .wall--aside .wall-bar {
    position: static;
    grid-row: 3;
    justify-self: center;
    max-height: none;
    margin-bottom: 8px;
    transform: none;
  }

  /* gone, it gives its place to the notes */
  .wall--aside.wall--idle .wall-bar:not(:has(:focus-visible)) {
    position: absolute;
    grid-row: auto;
    bottom: 8px;
    margin: 0;
    transform: translateX(-50%);
  }
}
</style>
