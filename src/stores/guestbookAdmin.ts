import { defineStore } from 'pinia'
import { ref } from 'vue'
import HttpClient from '@/interceptors/HttpClient'
import { ApiRoute } from '@/constants/ApiRoute'
import type {
  GuestbookAdminEvent,
  GuestbookAdminGuest,
  GuestbookAdminMessage,
} from '@/interfaces/Guestbook.model'

const ADMIN = ApiRoute.GUESTBOOK.ADMIN

export const useGuestbookAdminStore = defineStore('guestbookAdmin', () => {
  const event = ref<GuestbookAdminEvent | null>(null)
  const guests = ref<GuestbookAdminGuest[]>([])
  const messages = ref<GuestbookAdminMessage[]>([])

  async function load() {
    const res = await HttpClient.get(ADMIN.EVENT)
    event.value = res.data.data.event
    if (event.value) await loadPeople()
  }

  async function loadPeople() {
    const [g, m] = await Promise.all([HttpClient.get(ADMIN.GUESTS), HttpClient.get(ADMIN.MESSAGES)])
    guests.value = g.data.data.guests
    messages.value = m.data.data.messages
  }

  async function post(path: string, body: object = {}) {
    const res = await HttpClient.post(path, body)
    return res.data.data
  }

  async function save(changes: {
    title?: string
    tableCount?: number
    isOpen?: boolean
    isPaused?: boolean
  }) {
    event.value = await post(ADMIN.EVENT, changes)
  }

  const rotateJoinLink = async () => (event.value = await post(ADMIN.ROTATE_JOIN_LINK))
  const rotateWallKey = async () => (event.value = await post(ADMIN.ROTATE_WALL_KEY))

  async function setHidden(id: number, hidden: boolean) {
    await post(hidden ? ADMIN.HIDE_MESSAGE(id) : ADMIN.UNHIDE_MESSAGE(id))
    await loadPeople()
  }

  async function deleteMessage(id: number) {
    await post(ADMIN.DELETE_MESSAGE(id))
    await loadPeople()
  }

  async function removeGuest(id: number) {
    await post(ADMIN.REMOVE_GUEST(id))
    await loadPeople()
  }

  /** The server builds the CSV and neutralises cells that a spreadsheet would run as formulas. */
  async function exportCsv(): Promise<Blob> {
    const res = await HttpClient.get(ADMIN.EXPORT, { responseType: 'blob' })
    return res.data as Blob
  }

  return {
    event,
    guests,
    messages,
    load,
    loadPeople,
    save,
    rotateJoinLink,
    rotateWallKey,
    setHidden,
    deleteMessage,
    removeGuest,
    exportCsv,
  }
})
