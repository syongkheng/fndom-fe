import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { i18n } from '@shared/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))
vi.mock('@shared/hooks/useNav', () => ({ useNav: () => ({ redirectToLanding: vi.fn() }) }))

import ProfileView from '../authenticated/ProfileView.vue'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { SITE } from '@shared/site'

const t = (key: string) => i18n.global.t(key)
let wrapper: VueWrapper

async function open(roles: string[]) {
  useAuthenticationStore().userProfile = { username: 'demo', roles }
  wrapper = mount(ProfileView, {
    attachTo: document.body,
    global: {
      plugins: [i18n, ElementPlus],
      stubs: { transition: false },
      provide: { [SITE as symbol]: { brand: 'main' } },
    },
  })
  await flushPromises()
  return wrapper.findAll('button').find((b) => b.text() === t('profile.delete.button'))!
}

describe('ProfileView — delete account', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    http.get.mockResolvedValue({ data: { data: {} } })
  })
  afterEach(() => {
    wrapper.unmount()
    document.body.innerHTML = ''
  })

  it('opens the dialog', async () => {
    const button = await open(['TRAVEL_R3'])
    expect(button.attributes('disabled')).toBeUndefined()
    expect(document.querySelector('.delete-account-dialog')).toBeNull()
    await button.trigger('click')
    await flushPromises()
    expect(document.querySelector('.delete-account-dialog')).not.toBeNull()
  })

  it('shows an owner the button greyed out, with the reason', async () => {
    const button = await open(['SYSTEM_R5'])
    expect(button.attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain(t('profile.delete.ownerBlocked'))
  })
})
