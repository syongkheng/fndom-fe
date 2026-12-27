import { CLOSE_REPLACED, CLOSE_UNAUTHORISED } from '@/constants/Guestbook'

export type SocketStatus = 'connecting' | 'open' | 'reconnecting' | 'stopped'

const MAX_RETRY_MS = 15_000

export function guestbookSocketUrl(path: string): string {
  const base = new URL(import.meta.env.VITE_SERVER_BASE_URL, window.location.href)
  base.protocol = base.protocol === 'https:' ? 'wss:' : 'ws:'
  base.pathname = base.pathname.replace(/\/$/, '') + path
  return base.toString()
}

export interface GuestbookSocketOptions<T> {
  path: string
  /** First frame on every connection. */
  auth: () => object
  onMessage: (message: T) => void
  onStatus: (status: SocketStatus) => void
  /** 4000: a newer socket took over. 4401: the secret was refused. No automatic retry for either. */
  onRefused: (code: number) => void
}

/** Reconnects with back-off until closed (same pattern as the camera store). */
export function createGuestbookSocket<T>(options: GuestbookSocketOptions<T>) {
  let socket: WebSocket | null = null
  let retryMs = 1000
  let retryTimer: ReturnType<typeof setTimeout> | undefined

  function open() {
    clearTimeout(retryTimer)
    const ws = new WebSocket(guestbookSocketUrl(options.path))
    socket = ws
    ws.onopen = () => {
      if (socket === ws) ws.send(JSON.stringify(options.auth()))
    }
    ws.onmessage = (event) => {
      if (socket !== ws || typeof event.data !== 'string') return
      let message: T
      try {
        message = JSON.parse(event.data)
      } catch {
        return
      }
      // the server only speaks once it has accepted the auth frame
      retryMs = 1000
      options.onStatus('open')
      options.onMessage(message)
    }
    ws.onclose = (event) => {
      if (socket !== ws) return
      socket = null
      if (event.code === CLOSE_REPLACED || event.code === CLOSE_UNAUTHORISED) {
        options.onStatus('stopped')
        options.onRefused(event.code)
        return
      }
      options.onStatus('reconnecting')
      retryTimer = setTimeout(open, retryMs * (0.8 + Math.random() * 0.4))
      retryMs = Math.min(retryMs * 2, MAX_RETRY_MS)
    }
  }

  return {
    connect() {
      if (socket) return
      options.onStatus('connecting')
      open()
    },
    close() {
      clearTimeout(retryTimer)
      const ws = socket
      socket = null
      ws?.close()
    },
    send(message: object): boolean {
      if (socket?.readyState !== WebSocket.OPEN) return false
      socket.send(JSON.stringify(message))
      return true
    },
    /** Bytes still waiting to leave. */
    get bufferedAmount(): number {
      return socket?.bufferedAmount ?? 0
    },
  }
}
