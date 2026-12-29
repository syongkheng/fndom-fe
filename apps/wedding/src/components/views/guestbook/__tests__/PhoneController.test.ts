import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'
import { HOP_MS } from '@/constants/Guestbook'
import { i18n } from '@/i18n'
import { useGuestbookGuestStore } from '@/stores/guestbookGuest'
import PhoneController from '../PhoneController.vue'
import RoomPicture from '../RoomPicture.vue'

/** A guest's session, open. */
function seated() {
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
  return store
}

describe('PhoneController', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('sends one jump until the hop is over', async () => {
    vi.useFakeTimers()
    const store = seated()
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

  it('greys what does nothing while the room says goodbye, and says why', async () => {
    const store = seated()
    const wrapper = mount(PhoneController, {
      global: { plugins: [i18n], stubs: { GuestScene: true, RoomPicture: true } },
    })
    const greyed = () =>
      wrapper
        .findAll('button[disabled]')
        .map((button) => button.attributes('aria-label') ?? button.text())
    const walking = ['Move up', 'Move left', 'Move right', 'Move down']
    const room = async (seen: 'none' | 'in' | 'out' | null) => {
      wrapper.findComponent(RoomPicture).vm.$emit('farewell', seen)
      await nextTick()
    }

    expect(greyed()).toEqual([])
    // with only the cue to go by, nobody can tell whether there is anyone left to wave
    store.moment = 'farewell'
    await nextTick()
    expect(greyed()).toEqual([...walking, 'Say hi', 'Jump'])
    // the picture says their guest is still there, and later that they have gone
    await room('in')
    expect(greyed()).toEqual([...walking, 'Jump'])
    await room('out')
    expect(greyed()).toEqual([...walking, 'Say hi', 'Jump'])
    // the picture is the better judge: a goodbye stopped at the screen is over
    await room('none')
    expect(greyed()).toEqual([])
    // over, they are all live again: a press brings the guest back
    await room(null)
    store.moment = null
    await nextTick()
    expect(greyed()).toEqual([])
    wrapper.unmount()
  })

  it('still says to look up for a message asked for on the way out', async () => {
    const store = seated()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const wrapper = mount(PhoneController, { global: { plugins: [i18n] } })
    const said = () => wrapper.get('[role="status"]').text()
    store.moment = 'farewell'
    store.greetWait = 15
    await nextTick()
    expect(said()).toContain('Look up!')
    store.greetWait = 0
    await nextTick()
    expect(said()).toContain('Goodbye!')
    wrapper.unmount()
  })

  it('says goodbye where it would greet, when there is no picture to say it in', async () => {
    const store = seated()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    const wrapper = mount(PhoneController, { global: { plugins: [i18n] } })
    store.moment = 'farewell'
    await nextTick()
    expect(wrapper.get('[role="status"]').text()).toContain('Goodbye!')
    store.moment = null
    await nextTick()
    expect(wrapper.get('[role="status"]').text()).not.toContain('Goodbye!')
    wrapper.unmount()
  })
})
