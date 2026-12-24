import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { isAxiosError } from 'axios'
import HttpClient from '@/interceptors/HttpClient'
import { ApiRoute } from '@/constants/ApiRoute'
import { CLOSE_REPLACED } from '@/constants/Guestbook'
import { StorageKey, StorageUtils } from '@/utilities/StorageUtils'
import { createGuestbookSocket, type SocketStatus } from '@/utilities/guestbook/socket'
import type {
  GuestbookAction,
  GuestbookAvatar,
  GuestbookMe,
  GuestbookOwnMessage,
  GuestbookPhoneServerMessage,
  GuestbookPublicEvent,
} from '@/interfaces/Guestbook.model'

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

  let joinToken = ''
  /** The guest page was left: nothing may open the socket again. */
  let left = false
  let retryTimer: ReturnType<typeof setTimeout> | undefined
  let guestToken = StorageUtils.get<string>(StorageKey.GUESTBOOK_GUEST_TOKEN)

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
        // anything that changed while we were away
        void refresh()
      } else if (message.type === 'event_updated') {
        const { title, tableCount, isOpen, isPaused } = message
        me.value.event = { title, tableCount, isOpen, isPaused }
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

  function forget() {
    socket.close()
    guestToken = null
    me.value = null
    StorageUtils.remove(StorageKey.GUESTBOOK_GUEST_TOKEN)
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

  async function load(token: string) {
    joinToken = token
    left = false
    phase.value = 'loading'
    // another tab may have joined, or been removed, since this one opened
    guestToken = StorageUtils.get<string>(StorageKey.GUESTBOOK_GUEST_TOKEN)
    if (guestToken) {
      try {
        const res = await HttpClient.get(ApiRoute.GUESTBOOK.ME, headers())
        me.value = res.data.data as GuestbookMe
        return goLive()
      } catch (error) {
        if (failureOf(error).status !== 401) {
          phase.value = 'error'
          return
        }
        forget()
      }
    }
    try {
      const res = await HttpClient.get(ApiRoute.GUESTBOOK.JOIN(token))
      info.value = res.data.data as GuestbookPublicEvent
      phase.value = info.value.isOpen ? 'join' : 'closed'
    } catch (error) {
      phase.value = failureOf(error).status === 404 ? 'invalid' : 'error'
    }
  }

  /** Another tab of this phone may have joined since this form opened. */
  async function resumeStored(): Promise<boolean> {
    const stored = StorageUtils.get<string>(StorageKey.GUESTBOOK_GUEST_TOKEN)
    if (!stored) return false
    guestToken = stored
    try {
      const res = await HttpClient.get(ApiRoute.GUESTBOOK.ME, headers())
      me.value = res.data.data as GuestbookMe
      goLive()
      return true
    } catch (error) {
      if (failureOf(error).status !== 401) throw error
      forget()
      return false
    }
  }

  /** One join at a time across this phone's tabs, where the browser can lock. */
  async function join(nickname: string, tableNo: number, avatar: GuestbookAvatar): Promise<void> {
    const run = async () => {
      if (!(await resumeStored())) await create(nickname, tableNo, avatar)
    }
    await (navigator.locks ? navigator.locks.request('guestbook-join', run) : run())
  }

  async function create(nickname: string, tableNo: number, avatar: GuestbookAvatar) {
    try {
      const res = await HttpClient.post(
        ApiRoute.GUESTBOOK.JOIN(joinToken),
        { nickname, tableNo, avatar },
        headers(),
      )
      const joined = res.data.data as GuestbookMe & { guestToken: string }
      guestToken = joined.guestToken
      StorageUtils.set(StorageKey.GUESTBOOK_GUEST_TOKEN, joined.guestToken)
      me.value = joined
      goLive()
    } catch (error) {
      const failure = failureOf(error)
      if (failure.code === 'guestbook_closed') phase.value = 'closed'
      if (failure.status === 404) phase.value = 'invalid'
      if (failure.code === 'invalid_request_tableNo' && failure.typeOfError === 'limit') {
        info.value?.fullTables.push(tableNo)
      }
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

  async function sendMessage(publicText: string, privateText: string) {
    try {
      const res = await HttpClient.post(
        ApiRoute.GUESTBOOK.MESSAGES,
        { publicText, privateText },
        headers(),
      )
      const data = res.data.data as { message: GuestbookOwnMessage; messagesRemaining: number }
      me.value?.messages.push(data.message)
      if (me.value) me.value.messagesRemaining = data.messagesRemaining
    } catch (error) {
      if (!(await handleRemoved(error))) throw error
    }
  }

  const act = (action: GuestbookAction) => socket.send({ type: 'action', action })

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
    clearTimeout(retryTimer)
    socket.close()
  }

  return {
    phase,
    info,
    me,
    event,
    connection,
    replaced,
    load,
    join,
    resumeStored,
    updateAvatar,
    sendMessage,
    act,
    takeOver,
    wake,
    disconnect,
  }
})
