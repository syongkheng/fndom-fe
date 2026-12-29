import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import NotesUnlockDialog from '../NotesUnlockDialog.vue'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'

const t = (key: string) => i18n.global.t(key)
let wrapper: VueWrapper

const button = (key: string) =>
  [...document.body.querySelectorAll('button')].find((el) => el.textContent?.trim() === t(key))

async function unlockOnce() {
  button('guestbook.unlock.send')!.click()
  await flushPromises()
  const cell = document.body.querySelector<HTMLInputElement>('.otp-cell')!
  const paste = new Event('paste', { bubbles: true, cancelable: true })
  Object.assign(paste, { clipboardData: { getData: () => '123456' } })
  cell.dispatchEvent(paste)
  await flushPromises()
}

async function reopen() {
  await wrapper.setProps({ open: false })
  await wrapper.setProps({ open: true })
  await flushPromises()
}

describe('NotesUnlockDialog', () => {
  beforeEach(async () => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    http.post.mockReset().mockImplementation((path: string) =>
      Promise.resolve({
        data: {
          data: path.endsWith('/code')
            ? { sent: true, resendInSeconds: 60 }
            : { token: 'proof', expiresInSeconds: 1800 },
        },
      }),
    )
    wrapper = mount(NotesUnlockDialog, {
      props: { open: true, eventId: 3 },
      global: { plugins: [i18n, ElementPlus] },
      attachTo: document.body,
    })
    await flushPromises()
  })

  afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
    vi.useRealTimers()
  })

  it.each([
    ['Lock now', () => useGuestbookAdminStore().lock()],
    ['the time running out', () => vi.advanceTimersByTime(1800_000)],
  ])('offers to send a new code after %s', async (_, shut) => {
    await unlockOnce()
    expect(useGuestbookAdminStore().unlockedFor(3)).toBe(true)
    shut()
    await reopen()
    expect(useGuestbookAdminStore().unlockedFor(3)).toBe(false)
    expect(button('guestbook.unlock.send')).toBeDefined()
    expect(document.body.querySelector('.otp-cell')).toBeNull()
  })
})
