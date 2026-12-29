import { defineStore } from 'pinia'
import { computed, reactive, ref } from 'vue'
import { isAxiosError } from 'axios'
import HttpClient from '@shared/interceptors/HttpClient'
import { ApiRoute } from '@shared/constants/ApiRoute'
import { PRIVACY_POLICY_VERSION } from '@shared/constants/Privacy'
import {
  BUBBLE_MS,
  CLOSE_REPLACED,
  GAP_MS,
  GREET_COOLDOWN_MS,
  MOMENT_MS,
  MOMENTS,
  needsCouple,
} from '@/constants/Guestbook'
import {
  findSession,
  readSession,
  removeSession,
  saveSession,
} from '@/utilities/guestbook/sessions'
import { createGuestbookSocket, type SocketStatus } from '@/utilities/guestbook/socket'
import type {
  GuestbookAction,
  GuestbookAvatar,
  GuestbookCue,
  GuestbookMe,
  GuestbookMoment,
  GuestbookOwnMessage,
  GuestbookPhoneServerMessage,
  GuestbookPublicEvent,
  RoomMessage,
} from '@/interfaces/Guestbook.model'
import type { RoomFeed } from './guestControls'

export type GuestPhase = 'loading' | 'invalid' | 'error' | 'closed' | 'join' | 'live'

export interface GuestbookFailure {
  status?: number
  code?: string
  typeOfError?: string
}

export function failureOf(error: unknown): GuestbookFailure {
  if (!isAxiosError(error)) return {}
  const data = (error.response?.data as { data?: GuestbookFailure } | undefined)?.data
  return { status: error.response?.status, code: data?.code, typeOfError: data?.typeOfError }
}

export const useGuestbookGuestStore = defineStore('guestbookGuest', () => {
  const phase = ref<GuestPhase>('loading')
  const info = ref<GuestbookPublicEvent | null>(null)
  const me = ref<GuestbookMe | null>(null)
  const connection = ref<SocketStatus>('stopped')
  /** The controls were opened in another tab or phone with the same token. */
  const replaced = ref(false)
  /** Seconds until the wall will take "show my message" again; it ignores a repeat before then. */
  const greetWait = ref(0)
  let greetTimer: ReturnType<typeof setInterval> | undefined
  /** What is playing on the wall, so a guest knows to look up. */
  const moment = ref<GuestbookMoment | null>(null)
  let momentTimer: ReturnType<typeof setTimeout> | undefined
  /** When the couple will have walked in, and the line kept until then. */
  let arrivesAt = 0
  let nextTimer: ReturnType<typeof setTimeout> | undefined
  /** What they have begun to write to the couple, until it is sent. */
  const drafts = reactive({ own: '', secret: '' })
  /** A message is on its way, whether or not they have left its form meanwhile. */
  const sending = ref(false)
  /** What became of it: up on the wall, kept as a secret, or not sent after all. */
  const outcome = ref<'shown' | 'kept' | 'failed' | 'noteUnavailable' | null>(null)
  let outcomeTimer: ReturnType<typeof setTimeout> | undefined

  /** The phone's view of the big screen is on, and who draws it. */
  let watching = false
  const roomListeners = new Set<(message: RoomMessage) => void>()
  let joinToken = ''
  let guestbookId: number | null = null
  /** The guest page was left: nothing may open the socket again. */
  let left = false
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let guestToken: string | null = null

  const event = computed(() => me.value?.event ?? info.value)
  const headers = () => ({ headers: { 'X-Guest-Token': guestToken ?? '' } })

  const socket = createGuestbookSocket<GuestbookPhoneServerMessage>({
    path: ApiRoute.GUESTBOOK.WS_PHONE,
    auth: () => ({ type: 'auth', token: guestToken }),
    onStatus: (status) => (connection.value = status),
    onMessage(message) {
      if (!me.value) return
      if (message.type === 'ready') {
        me.value.event.isPaused = message.isPaused
        // a new connection knows nothing of the last one's
        if (watching) socket.send({ type: 'watch', on: true })
        // anything that changed while we were away
        void refresh()
      } else if (message.type === 'event_updated') {
        const { title, tableCount, isOpen, isPaused, wishes } = message
        me.value.event = { title, tableCount, isOpen, isPaused, wishes }
      } else if (message.type === 'cue') {
        showMoment(message.cue)
      } else if (message.type === 'hush') {
        hush()
      } else if (message.type.startsWith('room')) {
        for (const listener of roomListeners) listener(message as RoomMessage)
      }
    },
    onRefused(code) {
      if (code === CLOSE_REPLACED) replaced.value = true
      // removed by the organiser, or a passing problem: ask over REST which it is
      else {
        void refresh().then((ok) => {
          if (ok && !left) retryTimer = setTimeout(() => socket.connect(), 5000)
        })
      }
    },
  })

  function clearGreetWait() {
    clearInterval(greetTimer)
    greetWait.value = 0
  }

  function holdGreeting(ms: number) {
    const seconds = Math.max(greetWait.value, Math.ceil(ms / 1000))
    clearGreetWait()
    greetWait.value = seconds
    greetTimer = setInterval(() => {
      // the wall's clock stands still while paused
      if (me.value?.event.isPaused) return
      if (--greetWait.value <= 0) clearGreetWait()
    }, 1000)
  }

  function clearMoment() {
    clearTimeout(momentTimer)
    moment.value = null
  }

  /** Said on the phone for as long as the wall takes to play it. */
  function showMoment(cue: GuestbookCue) {
    // as on the wall: lights are not a moment, and one goodbye asked for twice does not start over
    if (cue === 'lights' || (cue === 'farewell' && moment.value === 'farewell')) return
    clearTimeout(nextTimer)
    // the wall lets the couple arrive first: what is asked for on their way is said after it
    const arriving = moment.value === 'march' ? arrivesAt - Date.now() : 0
    if (needsCouple(cue) && arriving > 0) {
      nextTimer = setTimeout(() => showMoment(cue), arriving + GAP_MS)
      return
    }
    clearMoment()
    // stopping, resetting, or a moment a newer server knows and this phone does not
    if (!(MOMENTS as readonly string[]).includes(cue)) return
    const playing = cue as GuestbookMoment
    moment.value = playing
    if (playing === 'march') arrivesAt = Date.now() + MOMENT_MS.march
    momentTimer = setTimeout(clearMoment, MOMENT_MS[playing])
  }

  /** The screen has dropped what was still to come: it is not said, nor a goodbye it cut short. */
  function hush() {
    clearTimeout(nextTimer)
    if (moment.value === 'farewell') clearMoment()
  }

  function settle(value: typeof outcome.value) {
    clearTimeout(outcomeTimer)
    outcome.value = value
    // said for as long as a wish would be up
    if (value === 'kept') outcomeTimer = setTimeout(() => settle(null), BUBBLE_MS)
  }

  /** There is nothing left to wait for or to say. */
  function quiet() {
    clearGreetWait()
    clearTimeout(nextTimer)
    clearMoment()
    settle(null)
  }

  function forget() {
    quiet()
    socket.close()
    guestToken = null
    me.value = null
    if (guestbookId !== null) removeSession(guestbookId)
  }

  /** A 401 means the guest was removed: forget them and start over. */
  async function handleRemoved(error: unknown): Promise<boolean> {
    if (failureOf(error).status !== 401) return false
    forget()
    await load(joinToken)
    return true
  }

  async function refresh(): Promise<boolean> {
    try {
      const res = await HttpClient.get(ApiRoute.GUESTBOOK.ME, headers())
      me.value = res.data.data as GuestbookMe
      return true
    } catch (error) {
      await handleRemoved(error)
      return false
    }
  }

  function goLive() {
    phase.value = 'live'
    replaced.value = false
    if (!left) socket.connect()
  }

  /** Takes up a stored session; false (and forgotten) if that guest was removed. */
  async function resume(id: number, token: string): Promise<boolean> {
    guestbookId = id
    guestToken = token
    try {
      const res = await HttpClient.get(ApiRoute.GUESTBOOK.ME, headers())
      me.value = res.data.data as GuestbookMe
    } catch (error) {
      if (failureOf(error).status !== 401) throw error
      forget()
      return false
    }
    saveSession(id, { guestToken: token, joinToken })
    goLive()
    return true
  }

  async function load(token: string) {
    socket.close()
    clearTimeout(retryTimer)
    quiet()
    joinToken = token
    guestbookId = null
    guestToken = null
    me.value = null
    info.value = null
    left = false
    phase.value = 'loading'
    try {
      const known = findSession(token)
      if (known && (await resume(known.guestbookId, known.guestToken))) return
      const res = await HttpClient.get(ApiRoute.GUESTBOOK.JOIN(token))
      info.value = res.data.data as GuestbookPublicEvent
      guestbookId = info.value.guestbookId
      // the organiser may have changed the link since this phone joined
      const stored = readSession(guestbookId)
      if (stored && (await resume(guestbookId, stored.guestToken))) return
      phase.value = info.value.isOpen ? 'join' : 'closed'
    } catch (error) {
      phase.value = failureOf(error).status === 404 ? 'invalid' : 'error'
    }
  }

  /** Another tab of this phone may have joined this guestbook since the form opened. */
  async function resumeStored(): Promise<boolean> {
    const stored = guestbookId === null ? null : readSession(guestbookId)
    return stored ? resume(guestbookId!, stored.guestToken) : false
  }

  /** One join at a time across this phone's tabs, where the browser can lock. */
  async function join(nickname: string, avatar: GuestbookAvatar): Promise<void> {
    const run = async () => {
      if (!(await resumeStored())) await create(nickname, avatar)
    }
    const lock = `guestbook-join-${guestbookId}`
    await (navigator.locks ? navigator.locks.request(lock, run) : run())
  }

  async function create(nickname: string, avatar: GuestbookAvatar) {
    try {
      const res = await HttpClient.post(
        ApiRoute.GUESTBOOK.JOIN(joinToken),
        // the form that calls this has the guest's tick
        { nickname, avatar, consentVersion: PRIVACY_POLICY_VERSION },
        headers(),
      )
      const joined = res.data.data as GuestbookMe & { guestToken: string }
      guestToken = joined.guestToken
      guestbookId = joined.guestbookId
      saveSession(guestbookId, { guestToken: joined.guestToken, joinToken })
      me.value = joined
      goLive()
    } catch (error) {
      const failure = failureOf(error)
      if (failure.code === 'guestbook_closed') phase.value = 'closed'
      if (failure.status === 404) phase.value = 'invalid'
      throw error
    }
  }

  async function updateAvatar(avatar: GuestbookAvatar) {
    try {
      const res = await HttpClient.post(ApiRoute.GUESTBOOK.AVATAR, { avatar }, headers())
      me.value = res.data.data as GuestbookMe
    } catch (error) {
      if (!(await handleRemoved(error))) throw error
    }
  }

  /** Whether it was sent. One at a time: they have only a few, and a second tap must not cost one. */
  async function sendMessage(text: string, isSecret: boolean): Promise<boolean> {
    if (sending.value) return false
    sending.value = true
    settle(null)
    try {
      const res = await HttpClient.post(
        ApiRoute.GUESTBOOK.MESSAGES,
        { publicText: isSecret ? '' : text, privateText: isSecret ? text : '' },
        headers(),
      )
      const data = res.data.data as { message: GuestbookOwnMessage } & Pick<
        GuestbookMe,
        'messagesRemaining' | 'secretNotesRemaining'
      >
      me.value?.messages.push(data.message)
      if (me.value) {
        me.value.messagesRemaining = data.messagesRemaining
        me.value.secretNotesRemaining = data.secretNotesRemaining
      }
      // it goes straight up on the wall, which ignores a greeting while it shows
      if (!isSecret) holdGreeting(BUBBLE_MS)
      settle(isSecret ? 'kept' : 'shown')
      return true
    } catch (error) {
      // unless they had been removed, and are starting over
      if (!(await handleRemoved(error)))
        settle(failureOf(error).code === 'notes_unavailable' ? 'noteUnavailable' : 'failed')
      return false
    } finally {
      sending.value = false
    }
  }

  function act(action: GuestbookAction) {
    socket.send({ type: 'action', action })
    if (action !== 'say_greeting') return
    holdGreeting(GREET_COOLDOWN_MS)
    settle(null)
  }

  const room: RoomFeed = {
    watch(on) {
      watching = on
      socket.send({ type: 'watch', on })
    },
    listen(listener) {
      roomListeners.add(listener)
      return () => roomListeners.delete(listener)
    },
  }

  function takeOver() {
    replaced.value = false
    socket.connect()
  }

  /** A phone waking up reconnects at once rather than waiting out the back-off. */
  function wake() {
    if (phase.value !== 'live' || replaced.value || connection.value === 'open') return
    socket.close()
    socket.connect()
  }

  function disconnect() {
    left = true
    watching = false
    clearTimeout(retryTimer)
    quiet()
    drafts.own = drafts.secret = ''
    socket.close()
  }

  return {
    phase,
    info,
    me,
    event,
    connection,
    replaced,
    greetWait,
    moment,
    drafts,
    sending,
    outcome,
    load,
    join,
    resumeStored,
    updateAvatar,
    sendMessage,
    act,
    room,
    takeOver,
    wake,
    disconnect,
  }
})
