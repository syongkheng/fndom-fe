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

const user = (id: string | number | null, username: string, roles: string[] = []) => ({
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
      data: { data: [user('Boss0001', 'boss', ['SYSTEM_R5']), user('Ab3dE9fG', 'amy')] },
    })
    http.post.mockResolvedValue({ data: { data: { updated: true } } })
  })

  afterEach(() => {
    wrapper?.unmount()
    document.body.innerHTML = ''
    vi.useRealTimers()
  })

  it('shows each user’s ID, and filters by name, email or ID', async () => {
    await open()
    expect(wrapper!.text()).toContain('ID Ab3dE9fG · Joined')
    await wrapper!.find('input').setValue('ab3de9fg')
    expect(wrapper!.findAll('.user-name').map((n) => n.text())).toEqual(['amy'])
    await wrapper!.find('input').setValue('AMY@')
    expect(wrapper!.findAll('.user-name').map((n) => n.text())).toEqual(['amy'])
    await wrapper!.find('input').setValue('nobody')
    expect(wrapper!.text()).toContain(t('admin.users.noMatch'))
  })

  it('filters without failing on a number (older server) or a missing id', async () => {
    http.get.mockResolvedValue({ data: { data: [user(7, 'old'), user(null, 'new')] } })
    await open()
    await wrapper!.find('input').setValue('7')
    expect(wrapper!.findAll('.user-name').map((n) => n.text())).toEqual(['old'])
    await wrapper!.find('input').setValue('zzz')
    expect(wrapper!.text()).toContain(t('admin.users.noMatch'))
  })

  it('shows no ID for an account without one, and will not save its roles', async () => {
    http.get.mockResolvedValue({ data: { data: [user(null, 'new')] } })
    await open()
    expect(wrapper!.find('.user-row .user-meta').text()).toMatch(/^Joined /)

    await wrapper!.find('.user-row').trigger('click')
    await flushPromises()
    roleOption('TRAVEL_R4').click()
    await flushPromises()
    expect(document.body.textContent).toContain(t('admin.users.noId'))
    expect(button(t('admin.users.review')).disabled).toBe(true)
    button(t('admin.users.review')).click()
    await flushPromises()
    expect(document.body.querySelector('.confirm-roles')).toBeNull()
    expect(http.post).not.toHaveBeenCalled()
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
    expect(http.post).toHaveBeenCalledExactlyOnceWith(
      ApiRoute.ADMIN.UPDATE_USER_ROLES('Ab3dE9fG'),
      {
        roles: ['TRAVEL_R4'],
      },
    )
  })

  it('keeps your own owner role out of reach, and says why', async () => {
    await open()
    await wrapper!.findAll('.user-row')[0]!.trigger('click')
    await flushPromises()
    expect(roleOption('SYSTEM_R5').disabled).toBe(true)
    expect(roleOption('SYSTEM_R5').textContent).toContain(t('admin.users.ownRole'))
  })
})
