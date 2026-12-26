import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

import { ApiRoute } from '@shared/constants/ApiRoute'
import { useAuthenticationStore } from '@shared/stores/authentication'
import UserManagementView from '@/components/views/users/UserManagementView.vue'

const t = (key: string) => i18n.global.t(key)
let wrapper: VueWrapper | undefined

const user = (id: number, username: string, roles: string[] = []) => ({
  id,
  username,
  email: `${username}@example.com`,
  system: 'fnd',
  roles,
  state: 'ACTIVE',
  lastLoggedInDt: null,
  createdDt: 1,
})

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/users')
  wrapper = mount(UserManagementView, {
    attachTo: document.body,
    global: { plugins: [i18n, router, ElementPlus], stubs: { transition: false } },
  })
  await flushPromises()
}

const button = (text: string) =>
  [...document.body.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!
const roleOption = (value: string) =>
  [...document.body.querySelectorAll<HTMLButtonElement>('.role-option')].find((b) =>
    b.textContent?.includes(t(`admin.roles.${value}.label`)),
  )!

describe('UserManagementView', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    useAuthenticationStore().userProfile.username = 'boss'
    http.get.mockReset()
    http.post.mockReset()
    http.get.mockResolvedValue({
      data: { data: [user(1, 'boss', ['SYSTEM_R5']), user(2, 'amy')] },
    })
    http.post.mockResolvedValue({ data: { data: { updated: true } } })
  })

  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
    vi.useRealTimers()
  })

  it('filters by name or email', async () => {
    await open()
    await wrapper!.find('input').setValue('AMY@')
    expect(wrapper!.findAll('.user-name').map((n) => n.text())).toEqual(['amy'])
    await wrapper!.find('input').setValue('nobody')
    expect(wrapper!.text()).toContain(t('admin.users.noMatch'))
  })

  it('reads a role change back and saves only after a pause and a confirm', async () => {
    await open()
    await wrapper!.findAll('.user-row')[1]!.trigger('click')
    await flushPromises()
    roleOption('TRAVEL_R4').click()
    await flushPromises()
    button(t('admin.users.review')).click()
    await flushPromises()

    expect(document.body.textContent).toContain(`${t('admin.roles.TRAVEL_R4.label')} (TRAVEL_R4)`)
    const confirm = button(t('admin.users.confirm'))
    expect(confirm.disabled).toBe(true)
    confirm.click()
    expect(http.post).not.toHaveBeenCalled()

    vi.advanceTimersByTime(500)
    await flushPromises()
    confirm.click()
    await flushPromises()
    expect(http.post).toHaveBeenCalledExactlyOnceWith(ApiRoute.ADMIN.UPDATE_USER_ROLES(2), {
      roles: ['TRAVEL_R4'],
    })
  })

  it('keeps your own owner role out of reach, and says why', async () => {
    await open()
    await wrapper!.findAll('.user-row')[0]!.trigger('click')
    await flushPromises()
    expect(roleOption('SYSTEM_R5').disabled).toBe(true)
    expect(roleOption('SYSTEM_R5').textContent).toContain(t('admin.users.ownRole'))
  })
})
