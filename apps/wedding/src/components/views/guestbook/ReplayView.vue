<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { isAxiosError } from 'axios'
import type { GuestbookReplay, GuestbookReplayNote } from '@/interfaces/Guestbook.model'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import {
  buildTimeline,
  busiestDay,
  createPlayer,
  notesOfDay,
  notesOut,
  replayDays,
  type Timeline,
  type WallSource,
} from '@/utilities/guestbook/replay'
import ConfirmDialog from './ConfirmDialog.vue'
import NotesUnlockDialog from './NotesUnlockDialog.vue'
import ReplayNotes from './ReplayNotes.vue'
import ReplayTimeline from './ReplayTimeline.vue'
import WallView from './WallView.vue'

/** A day of the guestbook played back to its owner, on the screen as the guests saw it. */
const SPEEDS = [1, 2, 4]

const route = useRoute()
const { t, locale } = useI18n()
const store = useGuestbookAdminStore()
const auth = useAuthenticationStore()
const id = computed(() => Number(route.params.id))

const state = ref<'loading' | 'failed' | 'empty' | 'ready'>('loading')
const replay = shallowRef<GuestbookReplay | null>(null)
const days = computed(() => (replay.value ? replayDays(replay.value) : []))
const day = ref('')
const playing = ref(true)
const speed = ref(1)
/** How far in, in ms. */
const position = ref(0)
/** Counts the starts, so that each has a screen of its own. */
const run = ref(0)
const timeline = shallowRef<Timeline | null>(null)
const source = shallowRef<WallSource | null>(null)

/** It has played to its end. */
const over = ref(false)
/** It was playing as it came to the end, not paused there: going back from it then plays on. */
let ranOut = false
/** Where the screen is to be taken, once no other jump has been asked for in a moment. */
let wanted: number | null = null
/** On a big day each jump takes a while to work out: of several in quick succession, only the last is. */
const SETTLE_MS = 150
let askedAt = 0
/** Counts the jumps, so that the notes show the newest at once. */
const jumps = ref(0)

/** Whether the secret notes are beside the picture: off each time the replay is opened. */
const noting = ref(false)
/** The question before they first show: anyone who can see this screen can read them. */
const asking = ref(false)
/** Waiting for the couple's code. */
const unlocking = ref(false)
/** Once answered yes it is not asked again, until another guestbook is opened. */
let agreed = false
const notes = shallowRef<GuestbookReplayNote[]>([])
const notesStatus = ref<'loading' | 'failed' | 'signedOut' | 'ready'>('loading')
/** Of the notes asked for, only the newest answer is kept. */
let notesAsked = 0
/** And of the days asked for. */
let daysAsked = 0
/** What is playing is the day as last fetched: it could not be fetched again just now. */
const earlier = ref(false)

/** Takes down what was fetched, and drops any answer still on its way: it may be out of date. */
function clearNotes() {
  notes.value = []
  notesStatus.value = 'loading'
  return ++notesAsked
}

/** Asked for anew each time, with nothing from before: a note may have been hidden since. */
async function loadNotes() {
  const asked = clearNotes()
  try {
    const answer = await store.loadReplayNotes(id.value)
    if (asked !== notesAsked) return
    notes.value = answer
    notesStatus.value = 'ready'
  } catch (error) {
    if (asked !== notesAsked) return
    const signedOut = isAxiosError(error) && error.response?.status === 401
    notesStatus.value = signedOut ? 'signedOut' : 'failed'
  }
}

function showNotes(on: boolean) {
  noting.value = on
  asking.value = false
  unlocking.value = false
  if (on) void loadNotes()
  else clearNotes()
}

function toggleNotes() {
  if (noting.value) showNotes(false)
  else if (!store.unlockedFor(id.value)) unlocking.value = true
  else ask()
}

function ask() {
  unlocking.value = false
  if (agreed) showNotes(true)
  else asking.value = true
}

function agree() {
  agreed = true
  showNotes(true)
}

// locked: the notes come off the screen. Where that is for want of a sign-in, their place says so
watch(
  () => store.unlockedFor(id.value),
  (unlocked) => {
    if (unlocked || !noting.value) return
    if (!store.expired && auth.isAuthenticated) return showNotes(false)
    clearNotes()
    notesStatus.value = 'signedOut'
  },
)

function retryNotes() {
  if (!auth.isAuthenticated || store.unlockedFor(id.value)) return void loadNotes()
  showNotes(false)
  unlocking.value = true
}

const dayNotes = computed(() => (timeline.value ? notesOfDay(notes.value, timeline.value.day) : []))
/** A count, so that the list is made again only when another note comes out. */
const out = computed(() =>
  timeline.value ? notesOut(dayNotes.value, timeline.value, position.value, over.value) : 0,
)
const notesShown = computed(() => dayNotes.value.slice(0, out.value))
const avatars = computed(() => new Map(replay.value?.guests.map((g) => [g.id, g.avatar])))

function start() {
  const now = buildTimeline(replay.value!, day.value)
  const player = createPlayer(now)
  timeline.value = now
  position.value = 0
  playing.value = true
  over.value = false
  ranOut = false
  wanted = null
  run.value++
  source.value = {
    start: player.start,
    advance(ms, renew) {
      if (wanted !== null) {
        // another may be on its way: the picture stays as it is until then
        if (performance.now() - askedAt < SETTLE_MS) return player.advance(0)
        // the model only goes onwards: to go back, a new one is run up to there
        if (wanted < Math.min(player.advance(0), now.duration)) renew()
        player.seek(wanted)
        wanted = null
      }
      const at = player.advance(playing.value ? ms * speed.value : 0)
      // over: the last of it stays up
      over.value = player.over
      if (over.value && playing.value) {
        ranOut = true
        playing.value = false
      }
      position.value = Math.min(at, now.duration)
      return at
    },
  }
  if (noting.value) void loadNotes()
}

/** No answer, or a server with none to give just now, as against one that will not show the day. */
function isPassing(error: unknown) {
  if (!isAxiosError(error)) return false
  const status = error.response?.status
  return status === undefined || status >= 500 || status === 429
}

/**
 * Fetches the day and plays it from the start. Every start fetches anew, so that what has been hidden
 * or removed since is not played again. The screen stays up meanwhile, and where the day cannot be had
 * what was fetched before plays again, saying so. A refusal drops it: deleted, or signed out, it may
 * no longer be shown.
 */
async function load() {
  const asked = ++daysAsked
  if (state.value !== 'ready') state.value = 'loading'
  // asked for again once the day is here
  clearNotes()
  let answer: GuestbookReplay
  try {
    answer = await store.loadReplay(id.value)
  } catch (error) {
    if (asked !== daysAsked) return
    if (state.value === 'ready' && isPassing(error)) {
      earlier.value = true
      start()
    } else {
      replay.value = null
      state.value = 'failed'
    }
    return
  }
  if (asked !== daysAsked) return
  earlier.value = false
  replay.value = answer
  if (!days.value.length) {
    state.value = 'empty'
    return
  }
  // the day being watched, while there is still such a day
  if (!days.value.some((one) => one.day === day.value)) day.value = busiestDay(days.value)
  start()
  state.value = 'ready'
}
watch(
  id,
  () => {
    state.value = 'loading'
    day.value = ''
    agreed = false
    showNotes(false)
    void load()
  },
  { immediate: true },
)

/**
 * To `to` of the day on the screen, with nothing fetched. Playing and paused stay as they are, and a
 * replay that ran out plays on from where it is taken back to.
 */
function jump(to: number) {
  if (over.value && to < timeline.value!.duration) {
    over.value = false
    if (ranOut) playing.value = true
    ranOut = false
  }
  wanted = to
  askedAt = performance.now()
  position.value = to
  jumps.value++
}

/** A moment picked by name is played from its start. */
function pickMoment(at: number) {
  jump(at)
  playing.value = true
}

function toggle() {
  // once it is over, play means from the start
  if (over.value) return void load()
  playing.value = !playing.value
}

function pickDay(event: Event) {
  day.value = (event.target as HTMLSelectElement).value
  void load()
}

const dayName = (day: string) =>
  new Date(`${day}T12:00`).toLocaleDateString(locale.value, { dateStyle: 'medium' })
</script>

<template>
  <WallView v-if="state === 'ready' && source" :key="run" :source="source">
    <template #bar="{ meant, fullscreen, hold, hide }">
      <p v-if="earlier" class="replay-earlier" role="status">{{ t('guestbook.replay.earlier') }}</p>
      <!--
        on top: what is touched here is taller than the line, and reaches up past the bar, where the
        screen's foot cuts nothing off
      -->
      <div class="wall-row replay-progress">
        <!-- in this line it makes the bar no taller, which lies over the couple's way in -->
        <button
          v-if="replay?.isCouple"
          type="button"
          class="replay-switch"
          :aria-pressed="noting"
          @click="meant($event) && toggleNotes()"
        >
          <span>{{ t('guestbook.replay.notes.show') }}</span>
        </button>
        <ReplayTimeline
          :timeline="timeline!"
          :position="position"
          :meant="meant"
          @jump="jump"
          @pick="pickMoment"
          @hold="hold"
          @hide="hide"
        />
      </div>
      <div class="wall-row">
        <button type="button" class="wall-cue replay-play" @click="meant($event) && toggle()">
          {{ t(playing ? 'guestbook.replay.pause' : 'guestbook.replay.play') }}
        </button>
        <button type="button" class="wall-cue" @click="meant($event) && load()">
          {{ t('guestbook.replay.restart') }}
        </button>
        <button
          v-for="n in SPEEDS"
          :key="n"
          type="button"
          class="wall-cue replay-short"
          :aria-pressed="speed === n"
          @click="meant($event) && (speed = n)"
        >
          {{ t('guestbook.replay.speed', { n }) }}
        </button>
        <select
          v-if="days.length > 1"
          class="wall-cue"
          :value="day"
          :aria-label="t('guestbook.replay.day')"
          @mousedown="meant($event) || $event.preventDefault()"
          @change="pickDay"
        >
          <option v-for="one in days" :key="one.day" :value="one.day">
            {{ dayName(one.day) }}
          </option>
        </select>
        <button type="button" class="wall-cue replay-short" @click="meant($event) && fullscreen()">
          {{ t('guestbook.wall.fullscreen') }}
        </button>
        <!-- caught on its way down, before the link takes it -->
        <RouterLink
          class="wall-cue"
          :to="`/guestbook/${id}`"
          @click.capture="meant($event) || $event.preventDefault()"
        >
          {{ t('guestbook.replay.back') }}
        </RouterLink>
      </div>
    </template>
    <template v-if="noting" #side>
      <ReplayNotes
        :notes="notesShown"
        :total="dayNotes.length"
        :status="notesStatus"
        :avatars="avatars"
        :held="!playing && !over"
        :jumps="jumps"
        @retry="retryNotes"
      />
    </template>
  </WallView>

  <main v-else class="replay-state">
    <p v-if="state === 'loading'" role="status">{{ t('guestbook.replay.loading') }}</p>
    <template v-else>
      <p role="status">
        {{ t(state === 'empty' ? 'guestbook.replay.empty' : 'guestbook.replay.failed') }}
      </p>
      <button v-if="state === 'failed'" type="button" class="bp-btn replay-btn" @click="load">
        {{ t('guestbook.state.retry') }}
      </button>
      <RouterLink class="bp-btn replay-btn" :to="`/guestbook/${id}`">
        {{ t('guestbook.replay.back') }}
      </RouterLink>
    </template>
  </main>

  <!-- in the middle, which the couple stand above -->
  <ConfirmDialog
    align-center
    :open="asking"
    :message="t('guestbook.replay.notes.confirm')"
    @confirm="agree"
    @cancel="asking = false"
  />
  <NotesUnlockDialog :open="unlocking" :event-id="id" @unlocked="ask" @close="unlocking = false" />
</template>

<style scoped>
/* the bar's buttons are dressed by the screen; these are only what is theirs */
a.wall-cue {
  text-decoration: none;
}

.replay-play {
  justify-content: center;
  min-width: 6.5em;
}

/* a short label still gets a finger's width */
.replay-short {
  justify-content: center;
  min-width: 44px;
}

.replay-earlier {
  margin: 0;
  color: #ffd65a;
  font-size: 0.85rem;
  line-height: 1.3;
  text-align: center;
}

option {
  background: #fbefe3;
  color: #161426;
}

.wall-row.replay-progress {
  flex-wrap: nowrap;
  align-items: center;
}

/* as tall as this line to look at, and 44px to touch: the rest of it reaches up, and into the gap below */
.replay-switch {
  flex: none;
  box-sizing: border-box;
  min-width: 44px;
  height: 44px;
  margin: -16px 0 -4px;
  padding: 16px 0 4px;
  border: 0;
  background: none;
  font-family: inherit;
  cursor: pointer;
}

.replay-switch span {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100%;
  padding: 0 8px;
  border-radius: var(--radius-sm);
  background: rgba(251, 239, 227, 0.1);
  color: #fbefe3;
  font-size: 0.8rem;
  font-weight: 700;
  white-space: nowrap;
}

.replay-switch:hover span {
  background: rgba(251, 239, 227, 0.22);
}

/* the ring goes round what is seen */
.replay-switch:focus-visible {
  outline: none;
}

.replay-switch:focus-visible span {
  outline: 2px solid #ffd65a;
}

.replay-switch[aria-pressed='true'] span {
  background: #fbefe3;
  color: #161426;
}

.replay-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 16px;
  min-height: 100dvh;
  padding: 16px;
  text-align: center;
}

.replay-state p {
  margin: 0;
}

.replay-btn {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  text-decoration: none;
}
</style>
