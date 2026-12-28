<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { isAxiosError } from 'axios'
import type { GuestbookReplay, GuestbookReplayNote } from '@/interfaces/Guestbook.model'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'
import {
  buildTimeline,
  busiestDay,
  createPlayer,
  notesOfDay,
  notesOut,
  replayDays,
  timeAt,
  type Timeline,
  type WallSource,
} from '@/utilities/guestbook/replay'
import ConfirmDialog from './ConfirmDialog.vue'
import ReplayNotes from './ReplayNotes.vue'
import WallView from './WallView.vue'

/** A day of the guestbook played back to its owner, on the screen as the guests saw it. */
const SPEEDS = [1, 2, 4]

const route = useRoute()
const { t, locale } = useI18n()
const store = useGuestbookAdminStore()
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

/** Whether the secret notes are beside the picture: off each time the replay is opened. */
const noting = ref(false)
/** The question before they first show: anyone who can see this screen can read them. */
const asking = ref(false)
/** Once answered yes it is not asked again, until another guestbook is opened. */
let agreed = false
const notes = shallowRef<GuestbookReplayNote[]>([])
const notesStatus = ref<'loading' | 'failed' | 'signedOut' | 'ready'>('loading')
/** Of the notes asked for, only the newest answer is kept. */
let notesAsked = 0

/** Asked for anew each time, with nothing from before: a note may have been hidden since. */
async function loadNotes() {
  const asked = ++notesAsked
  notes.value = []
  notesStatus.value = 'loading'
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
  if (on) return void loadNotes()
  notesAsked++
  notes.value = []
}

function toggleNotes() {
  if (noting.value) showNotes(false)
  else if (agreed) showNotes(true)
  else asking.value = true
}

function agree() {
  agreed = true
  showNotes(true)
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
  run.value++
  source.value = {
    start: player.start,
    advance(ms) {
      const at = player.advance(playing.value ? ms * speed.value : 0)
      // over: the last of it stays up
      over.value = player.over
      if (over.value) playing.value = false
      position.value = Math.min(at, now.duration)
      return at
    },
  }
  if (noting.value) void loadNotes()
}

/**
 * Fetches the day and plays it from the start. Every start fetches anew, so that what has been hidden
 * or removed since is not played again. The screen stays up meanwhile, and on a weak network what was
 * fetched before plays again.
 */
async function load() {
  if (state.value !== 'ready') state.value = 'loading'
  try {
    replay.value = await store.loadReplay(id.value)
    if (!days.value.length) {
      state.value = 'empty'
      return
    }
    // the day being watched, while there is still such a day
    if (!days.value.some((one) => one.day === day.value)) day.value = busiestDay(days.value)
    start()
    state.value = 'ready'
  } catch {
    if (state.value === 'ready') start()
    else state.value = 'failed'
  }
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

const clock = computed(() =>
  timeline.value
    ? new Date(timeAt(timeline.value, position.value)).toLocaleTimeString(locale.value, {
        hour: 'numeric',
        minute: '2-digit',
      })
    : '',
)
</script>

<template>
  <WallView v-if="state === 'ready' && source" :key="run" :source="source">
    <template #bar="{ meant, fullscreen }">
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
          class="wall-cue"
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
          @change="pickDay"
        >
          <option v-for="one in days" :key="one.day" :value="one.day">
            {{ dayName(one.day) }}
          </option>
        </select>
        <button
          type="button"
          class="wall-cue"
          :aria-pressed="noting"
          @click="meant($event) && toggleNotes()"
        >
          {{ t('guestbook.replay.notes.show') }}
        </button>
        <button type="button" class="wall-cue" @click="meant($event) && fullscreen()">
          {{ t('guestbook.wall.fullscreen') }}
        </button>
        <RouterLink class="wall-cue" :to="`/guestbook/${id}`">
          {{ t('guestbook.replay.back') }}
        </RouterLink>
      </div>
      <div class="wall-row replay-progress">
        <progress
          :value="position"
          :max="timeline!.duration"
          :aria-label="t('guestbook.replay.progress')"
        />
        <time>{{ clock }}</time>
      </div>
    </template>
    <template v-if="noting" #side>
      <ReplayNotes
        :notes="notesShown"
        :total="dayNotes.length"
        :status="notesStatus"
        :avatars="avatars"
        :held="!playing && !over"
        @retry="loadNotes"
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

option {
  background: #fbefe3;
  color: #161426;
}

.replay-progress {
  align-items: center;
}

.replay-progress progress {
  flex: 1;
  min-width: 160px;
  accent-color: #fbefe3;
}

.replay-progress time {
  color: #fbefe3;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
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
