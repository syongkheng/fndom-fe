import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const { get, post } = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: { get, post } }))

import { useGuestbookAdminStore } from '../guestbookAdmin'

const ok = (data: unknown) => Promise.resolve({ data: { data } })
const reply = (path: string) => {
  if (path.endsWith('/guests')) return ok({ guests: [] })
  if (path.endsWith('/messages')) return ok({ messages: [] })
  return ok({ id: Number(path.split('/').pop()) })
}

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
})

describe('guestbook owner store', () => {
  it('addresses everything by the guestbook on screen', async () => {
    get.mockImplementation(reply)
    post.mockReturnValue(ok({ id: 3 }))
    const store = useGuestbookAdminStore()
    await store.load(3)
    await store.removeGuest(8)
    await store.setHidden(4, true)
    expect(post.mock.calls.map((c) => c[0])).toEqual([
      '/guestbook/admin/events/3/guests/8/delete',
      '/guestbook/admin/events/3/messages/4/hide',
    ])
  })

  it('sends a moment to the screens and says how many heard', async () => {
    get.mockImplementation(reply)
    post.mockReturnValue(ok({ screens: 2 }))
    const store = useGuestbookAdminStore()
    await store.load(3)
    expect(await store.playMoment('cake')).toEqual({ screens: 2 })
    expect(post).toHaveBeenCalledWith(
      '/guestbook/admin/events/3/cue',
      { cue: 'cake' },
      { timeout: 10_000 },
    )
  })

  it('hears when a moment is turned down because the couple are not on stage', async () => {
    get.mockImplementation(reply)
    post.mockReturnValue(ok({ screens: 0, refused: true }))
    const store = useGuestbookAdminStore()
    await store.load(3)
    expect(await store.playMoment('toast')).toEqual({ screens: 0, refused: true })
  })

  it('asks for as many extras as wanted, each with a look, and takes the updated guestbook', async () => {
    get.mockImplementation(reply)
    post.mockReturnValue(ok({ id: 3, extraCount: 8 }))
    const store = useGuestbookAdminStore()
    await store.load(3)
    await store.setExtras(8)
    const [path, body] = post.mock.calls[0] as [string, { avatars: { hair: string }[] }]
    expect(path).toBe('/guestbook/admin/events/3/extras')
    expect(body.avatars).toHaveLength(8)
    expect(body.avatars.every((avatar) => !!avatar.hair)).toBe(true)
    expect(store.event?.extraCount).toBe(8)
  })

  it('takes the private notes off once the sign-in has ended, asked for beside a replay', async () => {
    get.mockImplementation(reply)
    const store = useGuestbookAdminStore()
    await store.load(3)
    get.mockReturnValueOnce(ok({ notes: [{ id: 1 }] }))
    await expect(store.loadReplayNotes(3)).resolves.toEqual([{ id: 1 }])
    expect(get).toHaveBeenLastCalledWith('/guestbook/admin/events/3/replay/notes')

    get.mockRejectedValueOnce({ isAxiosError: true, response: { status: 401 } })
    await expect(store.loadReplayNotes(3)).rejects.toBeTruthy()
    expect(store.expired).toBe(true)
    expect(store.event).toBeNull()
  })

  it('drops a slow answer for a guestbook no longer asked for', async () => {
    let release: (() => void) | undefined
    get.mockImplementation((path: string) =>
      path === '/guestbook/admin/events/1'
        ? new Promise((resolve) => (release = () => resolve({ data: { data: { id: 1 } } })))
        : reply(path),
    )
    const store = useGuestbookAdminStore()
    const first = store.load(1)
    await store.load(2)
    release?.()
    await first
    expect(store.event?.id).toBe(2)
  })
})
