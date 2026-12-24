import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createGuestbookSocket } from '../socket'

class FakeSocket {
  static OPEN = 1
  static all: FakeSocket[] = []
  readyState = 1
  sent: string[] = []
  onopen?: () => void
  onmessage?: (e: { data: string }) => void
  onclose?: (e: { code: number }) => void
  constructor(public url: string) {
    FakeSocket.all.push(this)
  }
  send(data: string) {
    this.sent.push(data)
  }
  close() {}
}

beforeEach(() => {
  FakeSocket.all = []
  vi.useFakeTimers()
  vi.stubGlobal('WebSocket', FakeSocket)
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function make() {
  const onRefused = vi.fn()
  const statuses: string[] = []
  const socket = createGuestbookSocket({
    path: '/guestbook/ws/wall',
    auth: () => ({ type: 'auth', key: 'k' }),
    onMessage: () => {},
    onStatus: (s) => statuses.push(s),
    onRefused,
  })
  socket.connect()
  return { onRefused, statuses }
}

describe('guestbook socket', () => {
  it('authenticates first, with the secret out of the URL, and reconnects after a drop', () => {
    const { statuses } = make()
    const [first] = FakeSocket.all
    expect(first.url).toBe('ws://api.test.invalid/guestbook/ws/wall')
    first.onopen!()
    expect(first.sent).toEqual(['{"type":"auth","key":"k"}'])
    first.onmessage!({ data: '{"type":"ready"}' })
    first.onclose!({ code: 1006 })
    vi.advanceTimersByTime(2000)
    expect(FakeSocket.all).toHaveLength(2)
    expect(statuses).toEqual(['connecting', 'open', 'reconnecting'])
  })

  it.each([4000, 4401])('does not retry after close %i', (code) => {
    const { onRefused } = make()
    FakeSocket.all[0].onclose!({ code })
    vi.advanceTimersByTime(60_000)
    expect(FakeSocket.all).toHaveLength(1)
    expect(onRefused).toHaveBeenCalledWith(code)
  })
})
