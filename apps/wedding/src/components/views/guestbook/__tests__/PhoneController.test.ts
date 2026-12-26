import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { HOP_MS } from '@/constants/Guestbook'
import { i18n } from '@/i18n'
import { useGuestbookGuestStore } from '@/stores/guestbookGuest'
import PhoneController from '../PhoneController.vue'

describe('PhoneController', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('sends one jump until the hop is over', async () => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    const store = useGuestbookGuestStore()
    store.me = {
      guestbookId: 1,
      guest: { id: 1, nickname: 'Ah Ma', avatar: {} as never },
      event: { title: 'T', tableCount: 2, isOpen: true, isPaused: false },
      messages: [],
      messagesRemaining: 3,
    }
    store.connection = 'open'
    const act = vi.spyOn(store, 'act').mockImplementation(() => {})
    const wrapper = mount(PhoneController, {
      global: { plugins: [i18n], stubs: { GuestScene: true } },
    })
    const jump = wrapper.findAll('button').find((button) => button.text() === 'Jump')!

    await jump.trigger('click')
    await jump.trigger('click')
    expect(act.mock.calls).toEqual([['jump']])
    expect(jump.attributes('disabled')).toBeUndefined()

    vi.advanceTimersByTime(HOP_MS)
    await jump.trigger('click')
    expect(act).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
})
