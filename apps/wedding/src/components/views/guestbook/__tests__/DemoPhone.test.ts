import { flushPromises, mount } from '@vue/test-utils'
import ElementPlus from 'element-plus'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { i18n } from '@/i18n'
import en from '@/locales/en'
import { character } from '@/utilities/guestbook/cast'
import { createTryParty, type PhonePage } from '@/utilities/guestbook/tryParty'
import DemoPhone from '../DemoPhone.vue'

const AVATAR = character('woman', () => 0)

describe('the demo phone', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null)
    localStorage.clear()
  })

  it('works the real screens without ever making a guest’s own store', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const party = createTryParty(en.guestbook.demo, 'You', AVATAR, { still: true })
    const act = vi.spyOn(party.controls, 'act')
    const wrapper = mount(DemoPhone, {
      props: {
        party,
        page: 'play',
        'onUpdate:page': (page: PhonePage) => void wrapper.setProps({ page }),
      },
      global: { plugins: [pinia, i18n, ElementPlus] },
      attachTo: document.body,
    })
    const press = async (name: string) => {
      const button = wrapper.findAll('button').find((b) => b.text() === name)
      await button!.trigger('click')
      await flushPromises()
    }

    await press('Say hi')
    await press('Jump')
    expect(act.mock.calls).toEqual([['say_hi'], ['jump']])

    await press('Send a message')
    await wrapper.find('form').trigger('submit')
    await flushPromises()
    expect(party.controls.me?.messages).toHaveLength(1)
    expect(wrapper.find('form').exists()).toBe(false)

    await press('Change my look')
    const look = wrapper.find('.tile')
    await look.trigger('click')
    await flushPromises()
    expect(party.controls.me?.guest.avatar).not.toEqual(AVATAR)
    expect(wrapper.find('.cast').exists()).toBe(false)

    expect(pinia.state.value.guestbookGuest).toBeUndefined()
    expect(localStorage.length).toBe(0)
    wrapper.unmount()
  })
})
