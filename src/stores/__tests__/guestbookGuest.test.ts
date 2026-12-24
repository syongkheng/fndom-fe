import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'

const { get, post, connect } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  connect: vi.fn(),
}))
vi.mock('@/interceptors/HttpClient', () => ({ default: { get, post } }))
vi.mock('@/utilities/guestbook/socket', () => ({
  createGuestbookSocket: () => ({ connect, close: vi.fn(), send: vi.fn() }),
}))

import { useGuestbookGuestStore } from '../guestbookGuest'

const KEY = 'guestbookGuestToken'
const failure = (status: number) =>
  new AxiosError('x', 'x', undefined, null, { status, data: { data: {} } } as AxiosResponse)
const ok = (data: unknown) => Promise.resolve({ data: { data } })

beforeEach(() => {
  localStorage.clear()
  vi.resetAllMocks()
  setActivePinia(createPinia())
})

describe('guestbook guest store', () => {
  it('comes back to the same guest with a stored token', async () => {
    localStorage.setItem(KEY, '"tok"')
    get.mockReturnValue(ok({ guest: { id: 1 }, event: { isOpen: true }, messages: [] }))
    const store = useGuestbookGuestStore()
    await store.load('join')
    expect(store.phase).toBe('live')
    expect(get).toHaveBeenCalledWith('/guestbook/me', { headers: { 'X-Guest-Token': 'tok' } })
    expect(connect).toHaveBeenCalled()
  })

  it('forgets a removed guest and offers to join again', async () => {
    localStorage.setItem(KEY, '"tok"')
    get.mockRejectedValueOnce(failure(401)).mockReturnValueOnce(ok({ isOpen: true }))
    const store = useGuestbookGuestStore()
    await store.load('join')
    expect(store.phase).toBe('join')
    expect(localStorage.getItem(KEY)).toBeNull()
  })

  it.each([
    [404, 'invalid'],
    [500, 'error'],
  ])('shows the right screen on %i', async (status, phase) => {
    get.mockRejectedValue(failure(status))
    const store = useGuestbookGuestStore()
    await store.load('join')
    expect(store.phase).toBe(phase)
  })

  it('shows closed to someone who has not joined', async () => {
    get.mockReturnValue(ok({ isOpen: false }))
    const store = useGuestbookGuestStore()
    await store.load('join')
    expect(store.phase).toBe('closed')
  })

  it('does not create a second avatar when another tab has joined meanwhile', async () => {
    get.mockReturnValueOnce(ok({ isOpen: true }))
    const store = useGuestbookGuestStore()
    await store.load('join')
    localStorage.setItem(KEY, '"other"')
    get.mockReturnValue(ok({ guest: { id: 7 }, event: { isOpen: true }, messages: [] }))
    await store.join('May', 1, {} as never)
    expect(post).not.toHaveBeenCalled()
    expect(store.phase).toBe('live')
    expect(store.me?.guest.id).toBe(7)
  })

  it('reads the stored token again when another tab has joined', async () => {
    get.mockReturnValueOnce(ok({ isOpen: true }))
    const store = useGuestbookGuestStore()
    await store.load('join')
    localStorage.setItem(KEY, '"other"')
    get.mockReturnValue(ok({ guest: { id: 7 }, event: { isOpen: true }, messages: [] }))
    await store.load('join')
    expect(get).toHaveBeenLastCalledWith('/guestbook/me', {
      headers: { 'X-Guest-Token': 'other' },
    })
    expect(store.phase).toBe('live')
  })
})
