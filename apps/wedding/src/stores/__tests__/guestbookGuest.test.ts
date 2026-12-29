import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { AxiosError, type AxiosResponse } from 'axios'
import { BUBBLE_MS, GAP_MS, MOMENT_MS } from '@/constants/Guestbook'

const { get, post, connect, wire } = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  connect: vi.fn(),
  wire: { receive: (_: unknown) => {} },
}))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: { get, post } }))
vi.mock('@/utilities/guestbook/socket', () => ({
  createGuestbookSocket: (options: { onMessage: (message: unknown) => void }) => {
    wire.receive = options.onMessage
    return { connect, close: vi.fn(), send: vi.fn() }
  },
}))

import { useGuestbookGuestStore } from '../guestbookGuest'

const KEY = 'guestbookSessions'
const store_ = (sessions: object) => localStorage.setItem(KEY, JSON.stringify(sessions))
const stored = () => JSON.parse(localStorage.getItem(KEY) ?? '{}')
const session = (guestToken: string, joinToken = 'join') => ({ guestToken, joinToken })
const me = (id = 1, guestbookId = 5) => ({
  guestbookId,
  guest: { id },
  event: { isOpen: true },
  messages: [],
})
const info = { guestbookId: 5, isOpen: true }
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
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('join')
    expect(store.phase).toBe('live')
    expect(get).toHaveBeenCalledWith('/guestbook/me', { headers: { 'X-Guest-Token': 'tok' } })
    expect(connect).toHaveBeenCalled()
  })

  it('forgets a removed guest and offers to join again', async () => {
    store_({ 5: session('tok') })
    get.mockRejectedValueOnce(failure(401)).mockReturnValueOnce(ok(info))
    const store = useGuestbookGuestStore()
    await store.load('join')
    expect(store.phase).toBe('join')
    expect(stored()).toEqual({})
  })

  it('keeps a separate guest for each guestbook on one phone', async () => {
    store_({ 5: session('tok') })
    get.mockReturnValueOnce(ok({ guestbookId: 9, isOpen: true }))
    post.mockReturnValue(ok({ ...me(2, 9), guestToken: 'second' }))
    const store = useGuestbookGuestStore()
    await store.load('other-book')
    expect(store.phase).toBe('join')
    // the first guestbook's token is not offered to the second
    expect(get).toHaveBeenCalledTimes(1)
    await store.join('May', {} as never)
    expect(post.mock.calls[0][2]).toEqual({ headers: { 'X-Guest-Token': '' } })
    expect(stored()).toEqual({ 5: session('tok'), 9: session('second', 'other-book') })
  })

  it('comes back after the organiser changes the guest link', async () => {
    store_({ 5: session('tok', 'old') })
    get.mockReturnValueOnce(ok(info)).mockReturnValueOnce(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('new')
    expect(store.phase).toBe('live')
    expect(stored()).toEqual({ 5: session('tok', 'new') })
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
    get.mockReturnValueOnce(ok(info))
    const store = useGuestbookGuestStore()
    await store.load('join')
    store_({ 5: session('other') })
    get.mockReturnValue(ok(me(7)))
    await store.join('May', {} as never)
    expect(post).not.toHaveBeenCalled()
    expect(store.phase).toBe('live')
    expect(store.me?.guest.id).toBe(7)
  })

  it('reads the stored token again when another tab has joined', async () => {
    get.mockReturnValueOnce(ok(info))
    const store = useGuestbookGuestStore()
    await store.load('join')
    store_({ 5: session('other') })
    get.mockReturnValue(ok(me(7)))
    await store.load('join')
    expect(get).toHaveBeenLastCalledWith('/guestbook/me', {
      headers: { 'X-Guest-Token': 'other' },
    })
    expect(store.phase).toBe('live')
  })

  it('holds "show my message" until the wall would take it again', async () => {
    vi.useFakeTimers()
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('join')
    store.act('say_hi')
    expect(store.greetWait).toBe(0)
    store.act('say_greeting')
    expect(store.greetWait).toBe(15)
    store.me!.event.isPaused = true
    vi.advanceTimersByTime(5000)
    expect(store.greetWait).toBe(15)
    store.me!.event.isPaused = false
    vi.advanceTimersByTime(15_000)
    expect(store.greetWait).toBe(0)
    vi.useRealTimers()
  })

  it('sends a wish to the screen, and a secret note to nobody but the couple', async () => {
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('join')
    const reply = (id: number) => ok({ message: { id }, messagesRemaining: 3 - id })

    post.mockReturnValueOnce(reply(1))
    expect(await store.sendMessage('Between us', true)).toBe(true)
    expect(post.mock.calls[0][1]).toEqual({ publicText: '', privateText: 'Between us' })
    // there is nothing of theirs on the screen to wait for
    expect([store.outcome, store.greetWait]).toEqual(['kept', 0])

    post.mockReturnValueOnce(reply(2))
    expect(await store.sendMessage('Be happy', false)).toBe(true)
    expect(post.mock.calls[1][1]).toEqual({ publicText: 'Be happy', privateText: '' })
    expect(store.outcome).toBe('shown')
    expect(store.greetWait).toBeGreaterThan(0)
    expect([store.me?.messages.length, store.me?.messagesRemaining]).toEqual([2, 1])
    store.disconnect()
  })

  it('says so when secret notes are unavailable', async () => {
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('join')
    post.mockRejectedValueOnce({
      isAxiosError: true,
      response: { status: 503, data: { data: { code: 'notes_unavailable' } } },
    })
    expect(await store.sendMessage('Between us', true)).toBe(false)
    expect(store.outcome).toBe('noteUnavailable')
    store.disconnect()
  })

  it('counts secret notes apart, where the server does', async () => {
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('join')
    post.mockReturnValueOnce(
      ok({ message: { id: 1 }, messagesRemaining: 3, secretNotesRemaining: 2 }),
    )
    await store.sendMessage('Between us', true)
    expect([store.me?.messagesRemaining, store.me?.secretNotesRemaining]).toEqual([3, 2])
    // an older one counts them together, and says nothing of them
    post.mockReturnValueOnce(ok({ message: { id: 2 }, messagesRemaining: 1 }))
    await store.sendMessage('Be happy', false)
    expect([store.me?.messagesRemaining, store.me?.secretNotesRemaining]).toEqual([1, undefined])
    store.disconnect()
  })

  it('takes a change of the message choices as it happens', async () => {
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('join')
    const event = { title: 'T', tableCount: 2, isOpen: true, isPaused: false }
    wire.receive({ type: 'event_updated', ...event, wishes: [{ id: 'baby' }] })
    expect(store.me?.event.wishes).toEqual([{ id: 'baby' }])
    wire.receive({ type: 'event_updated', ...event, wishes: null })
    expect(store.me?.event.wishes).toBeNull()
    store.disconnect()
  })

  it('says that a secret note is kept for a while, or until they show their wish', async () => {
    vi.useFakeTimers()
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    post.mockImplementation(() => ok({ message: { id: 1 }, messagesRemaining: 2 }))
    const store = useGuestbookGuestStore()
    await store.load('join')
    await store.sendMessage('Between us', true)
    vi.advanceTimersByTime(BUBBLE_MS - 1)
    expect(store.outcome).toBe('kept')
    vi.advanceTimersByTime(1)
    expect(store.outcome).toBeNull()
    await store.sendMessage('Between us', true)
    store.act('say_hi')
    expect(store.outcome).toBe('kept')
    store.act('say_greeting')
    expect(store.outcome).toBeNull()
    store.disconnect()
    vi.useRealTimers()
  })

  it('sends one message at a time, however often it is asked to', async () => {
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('join')
    let answer = (_: unknown) => {}
    post.mockReturnValueOnce(new Promise((resolve) => (answer = resolve)))
    const first = store.sendMessage('Be happy', false)
    expect(store.sending).toBe(true)
    expect(await store.sendMessage('Be happy', false)).toBe(false)
    expect(post).toHaveBeenCalledTimes(1)
    answer({ data: { data: { message: { id: 1 }, messagesRemaining: 2 } } })
    expect(await first).toBe(true)
    expect([store.sending, store.outcome]).toEqual([false, 'shown'])
    store.disconnect()
  })

  it('knows that a message was not sent, unless its guest had been removed', async () => {
    store_({ 5: session('tok') })
    get.mockReturnValueOnce(ok(me())).mockReturnValueOnce(ok(info))
    const store = useGuestbookGuestStore()
    await store.load('join')
    post.mockRejectedValueOnce(failure(500))
    expect(await store.sendMessage('Hello?', false)).toBe(false)
    expect([store.sending, store.outcome]).toEqual([false, 'failed'])
    // these are starting over
    post.mockRejectedValueOnce(failure(401))
    expect(await store.sendMessage('Hello?', false)).toBe(false)
    expect([store.phase, store.outcome]).toEqual(['join', null])
  })

  it('says what is playing on the screen, for as long as it plays', async () => {
    vi.useFakeTimers()
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('join')

    wire.receive({ type: 'cue', cue: 'kiss' })
    wire.receive({ type: 'cue', cue: 'lights' })
    expect(store.moment).toBe('kiss')
    vi.advanceTimersByTime(MOMENT_MS.kiss)
    expect(store.moment).toBeNull()

    wire.receive({ type: 'cue', cue: 'cake' })
    wire.receive({ type: 'cue', cue: 'stop' })
    expect(store.moment).toBeNull()
    wire.receive({ type: 'cue', cue: 'a_moment_of_the_future' })
    expect(store.moment).toBeNull()
    wire.receive({ type: 'cue', cue: 'dance' })
    store.disconnect()
    expect(store.moment).toBeNull()
    vi.useRealTimers()
  })

  it('says goodbye for as long as the wall takes, however often it is asked for', async () => {
    vi.useFakeTimers()
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('join')

    wire.receive({ type: 'cue', cue: 'farewell' })
    vi.advanceTimersByTime(MOMENT_MS.farewell - 10_000)
    wire.receive({ type: 'cue', cue: 'farewell' })
    vi.advanceTimersByTime(10_000)
    expect(store.moment).toBeNull()
    vi.useRealTimers()
  })

  it('says what was picked on the way in once the couple have arrived, as the wall plays it', async () => {
    vi.useFakeTimers()
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('join')

    wire.receive({ type: 'cue', cue: 'march' })
    vi.advanceTimersByTime(4000)
    wire.receive({ type: 'cue', cue: 'toast' })
    wire.receive({ type: 'cue', cue: 'cake' })
    expect(store.moment).toBe('march')
    vi.advanceTimersByTime(MOMENT_MS.march - 4000)
    expect(store.moment).toBeNull()
    vi.advanceTimersByTime(GAP_MS)
    expect(store.moment).toBe('cake')

    // stopped, or reset, nothing is left waiting
    for (const cue of ['stop', 'reset'] as const) {
      wire.receive({ type: 'cue', cue: 'march' })
      wire.receive({ type: 'cue', cue: 'kiss' })
      wire.receive({ type: 'cue', cue })
      expect(store.moment).toBeNull()
      vi.advanceTimersByTime(MOMENT_MS.march + GAP_MS)
      expect(store.moment).toBeNull()
    }
    vi.useRealTimers()
  })

  it('takes only what has yet to be said, and a goodbye, off a hush from the screen', async () => {
    vi.useFakeTimers()
    store_({ 5: session('tok') })
    get.mockReturnValue(ok(me()))
    const store = useGuestbookGuestStore()
    await store.load('join')

    wire.receive({ type: 'cue', cue: 'march' })
    wire.receive({ type: 'cue', cue: 'toast' })
    wire.receive({ type: 'hush' })
    // the couple still walk
    expect(store.moment).toBe('march')
    vi.advanceTimersByTime(MOMENT_MS.march + GAP_MS)
    expect(store.moment).toBeNull()

    wire.receive({ type: 'cue', cue: 'kiss' })
    wire.receive({ type: 'hush' })
    expect(store.moment).toBe('kiss')
    wire.receive({ type: 'cue', cue: 'farewell' })
    wire.receive({ type: 'hush' })
    expect(store.moment).toBeNull()
    vi.useRealTimers()
  })
})
