import { defineStore } from 'pinia'
import { ref } from 'vue'
import { isAxiosError } from 'axios'
import HttpClient from '@shared/interceptors/HttpClient'
import { ApiRoute } from '@shared/constants/ApiRoute'
import type {
  GuestbookAdminEvent,
  GuestbookAdminGuest,
  GuestbookAdminMessage,
  GuestbookCue,
  GuestbookReplay,
  GuestbookReplayNote,
  GuestbookSummary,
  GuestbookWish,
} from '@/interfaces/Guestbook.model'
import { character, EVERYONE } from '@/utilities/guestbook/cast'

const ADMIN = ApiRoute.GUESTBOOK.ADMIN

type Changes = {
  title?: string
  tableCount?: number
  isOpen?: boolean
  isPaused?: boolean
  /** Null is the standard six. */
  wishes?: GuestbookWish[] | null
}

const CUE_TIMEOUT_MS = 10_000
/** Carries the proof that the couple entered their emailed code. */
export const UNLOCK_HEADER = 'X-Guestbook-Unlock'

/** What a new guestbook is made of. */
export type NewGuestbook = {
  title: string
  tableCount: number
  consentVersion: string
  isCouple: boolean
  coupleEmail?: string
}

const lockedOut = (error: unknown) =>
  isAxiosError(error) && error.response?.data?.data?.code === 'notes_locked'

/** The signed-in owner's guestbooks, and the one being managed. */
export const useGuestbookAdminStore = defineStore('guestbookAdmin', () => {
  const guestbooks = ref<GuestbookSummary[]>([])
  const maxGuestbooks = ref(0)
  const event = ref<GuestbookAdminEvent | null>(null)
  const guests = ref<GuestbookAdminGuest[]>([])
  const messages = ref<GuestbookAdminMessage[]>([])
  /** The sign-in ran out while a guestbook was on screen. */
  const expired = ref(false)
  /** The guestbook last asked for: a slower answer for another one is dropped. */
  let wanted = 0
  /** Of the people lists asked for, only the newest answer is kept. */
  let peopleAsked = 0
  /** The same for the list of guestbooks, which signing out also throws away. */
  let listAsked = 0

  // ── The secret notes' unlock: in memory only, so a reload asks for a new code ──

  const unlock = ref<{ eventId: number; token: string; expiresAt: number } | null>(null)
  let lockTimer: ReturnType<typeof setTimeout> | undefined

  /** Shuts the notes, and takes down those already fetched. */
  function lock() {
    clearTimeout(lockTimer)
    unlock.value = null
    messages.value = shut(messages.value)
  }

  const shut = (list: GuestbookAdminMessage[]) =>
    list.map((message) => ({ ...message, privateText: null, noteUnreadable: false }))

  /** A sleeping computer runs timers late, so the time is looked at too. */
  function lockIfOver() {
    if (unlock.value && Date.now() >= unlock.value.expiresAt) lock()
  }
  document.addEventListener('visibilitychange', lockIfOver)

  function unlockedFor(id: number): boolean {
    return unlock.value?.eventId === id
  }

  /** The request settings that carry the unlock: none while locked. */
  function noteConfig(id: number): [{ headers: Record<string, string> }] | [] {
    lockIfOver()
    return unlockedFor(id) ? [{ headers: { [UNLOCK_HEADER]: unlock.value!.token } }] : []
  }

  async function post(path: string, body: object = {}) {
    const res = await HttpClient.post(path, body)
    return res.data.data
  }

  /** Emails the couple a code; says after how many seconds another may be asked for. */
  const requestNotesCode = async (id: number): Promise<number> =>
    (await post(ADMIN.NOTES_CODE(id))).resendInSeconds

  async function unlockNotes(id: number, code: string) {
    const { token, expiresInSeconds } = await post(ADMIN.NOTES_UNLOCK(id), { code })
    clearTimeout(lockTimer)
    expired.value = false
    unlock.value = { eventId: id, token, expiresAt: Date.now() + expiresInSeconds * 1000 }
    lockTimer = setTimeout(lock, expiresInSeconds * 1000)
    // the list on screen has no words in it yet; its own refresh tries again if this fails
    if (event.value?.id === id) await loadPeople().catch(() => {})
  }

  function clearList() {
    listAsked++
    guestbooks.value = []
    maxGuestbooks.value = 0
  }

  async function loadList() {
    // another account may have signed in since the last visit
    clearList()
    const asked = listAsked
    const res = await HttpClient.get(ADMIN.EVENTS)
    if (asked !== listAsked) return
    guestbooks.value = res.data.data.guestbooks
    maxGuestbooks.value = res.data.data.maxGuestbooks
  }

  const create = (body: NewGuestbook): Promise<GuestbookAdminEvent> => post(ADMIN.EVENTS, body)

  function clear() {
    expired.value = false
    event.value = null
    guests.value = []
    messages.value = []
  }

  /** Once the sign-in has run out, secret notes must not stay up for whoever sits down next. */
  function signOut(error: unknown) {
    if (!isAxiosError(error) || error.response?.status !== 401) return
    lock()
    clear()
    expired.value = true
  }

  async function load(id: number) {
    wanted = id
    clear()
    const res = await HttpClient.get(ADMIN.EVENT(id))
    if (wanted !== id) return
    event.value = res.data.data
    await loadPeople()
  }

  async function loadPeople() {
    const id = event.value!.id
    const asked = ++peopleAsked
    const config = noteConfig(id)
    const token = unlock.value?.token
    let answers
    try {
      answers = await Promise.all([
        HttpClient.get(ADMIN.GUESTS(id)),
        HttpClient.get(ADMIN.MESSAGES(id), ...config),
      ])
    } catch (error) {
      if (wanted === id) signOut(error)
      throw error
    }
    const [g, m] = answers
    if (wanted !== id || asked !== peopleAsked) return
    guests.value = g.data.data.guests
    // the server no longer takes the unlock: signed in anew, or the couple's email changed
    if (config.length && m.data.data.notesUnlocked === false && unlock.value?.token === token)
      lock()
    const list: GuestbookAdminMessage[] = m.data.data.messages
    // locked while this was on its way: its words are not to be shown
    messages.value = config.length && unlock.value?.token !== token ? shut(list) : list
  }

  async function setCoupleEmail(coupleEmail: string) {
    const id = event.value!.id
    try {
      await HttpClient.post(ADMIN.COUPLE_EMAIL(id), { coupleEmail }, ...noteConfig(id))
    } catch (error) {
      if (lockedOut(error)) lock()
      throw error
    }
    // an unlock holds for the email it was made for
    lock()
    const res = await HttpClient.get(ADMIN.EVENT(id))
    if (wanted !== id) return
    event.value = res.data.data
    await loadPeople()
  }

  /** Posts for the guestbook on screen and takes the updated one, unless it has changed meanwhile. */
  async function update(path: (id: number) => string, body: object = {}) {
    const id = event.value!.id
    const updated: GuestbookAdminEvent = await post(path(id), body)
    if (wanted === id) event.value = updated
  }

  const save = (changes: Changes) => update(ADMIN.EVENT, changes)
  const rotateJoinLink = () => update(ADMIN.ROTATE_JOIN_LINK)
  const rotateWallKey = () => update(ADMIN.ROTATE_WALL_KEY)

  /** How many extras walk about. Each gets a look here; the server keeps those already there. */
  const setExtras = (count: number) =>
    update(ADMIN.EXTRAS, {
      avatars: Array.from({ length: count }, (_, i) => character(EVERYONE[i % EVERYONE.length])),
    })

  /**
   * Asks every open wall screen to play something, and says how many heard; `refused` when it has to
   * wait for the march-in.
   */
  async function playMoment(cue: GuestbookCue): Promise<{ screens: number; refused?: boolean }> {
    // one that hangs must not leave the buttons waiting for good
    const path = ADMIN.CUE(event.value!.id)
    return (await HttpClient.post(path, { cue }, { timeout: CUE_TIMEOUT_MS })).data.data
  }

  async function remove() {
    await post(ADMIN.DELETE(event.value!.id))
    clear()
  }

  async function setHidden(messageId: number, hidden: boolean) {
    const path = hidden ? ADMIN.HIDE_MESSAGE : ADMIN.UNHIDE_MESSAGE
    await post(path(event.value!.id, messageId))
    await loadPeople()
  }

  async function deleteMessage(messageId: number) {
    await post(ADMIN.DELETE_MESSAGE(event.value!.id, messageId))
    await loadPeople()
  }

  async function removeGuest(guestId: number) {
    await post(ADMIN.REMOVE_GUEST(event.value!.id, guestId))
    await loadPeople()
  }

  /** A guestbook's days, for playing one back: the one asked for, not the one being managed. */
  const loadReplay = async (id: number): Promise<GuestbookReplay> =>
    (await HttpClient.get(ADMIN.REPLAY(id))).data.data

  /** The secret notes that may be shown beside a replay, as the guestbook holds them now. */
  async function loadReplayNotes(id: number): Promise<GuestbookReplayNote[]> {
    try {
      return (await HttpClient.get(ADMIN.REPLAY_NOTES(id), ...noteConfig(id))).data.data.notes
    } catch (error) {
      if (lockedOut(error)) lock()
      signOut(error)
      throw error
    }
  }

  /** The server builds the CSV and neutralises cells that a spreadsheet would run as formulas. */
  async function exportCsv(): Promise<Blob> {
    const id = event.value!.id
    const [config] = noteConfig(id)
    const res = await HttpClient.get(ADMIN.EXPORT(id), { ...config, responseType: 'blob' })
    return res.data as Blob
  }

  return {
    guestbooks,
    maxGuestbooks,
    event,
    guests,
    messages,
    expired,
    clearList,
    lock,
    unlockedFor,
    requestNotesCode,
    unlockNotes,
    setCoupleEmail,
    loadList,
    create,
    load,
    loadPeople,
    save,
    rotateJoinLink,
    rotateWallKey,
    setExtras,
    playMoment,
    remove,
    setHidden,
    deleteMessage,
    removeGuest,
    exportCsv,
    loadReplay,
    loadReplayNotes,
  }
})
