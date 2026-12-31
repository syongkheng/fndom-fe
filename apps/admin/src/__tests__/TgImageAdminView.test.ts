import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }) }))

import { ApiRoute } from '@shared/constants/ApiRoute'
import TgImageAdminView from '@/components/views/tools/TgImageAdminView.vue'

const t = (key: string) => i18n.global.t(key)
let wrapper: VueWrapper | undefined

const admin = (telegramUserId: number, receivesAlerts?: boolean, hasStarted = true) => ({
  telegramUserId,
  addedAt: 1_798_200_000_000,
  ...(receivesAlerts === undefined ? {} : { receivesAlerts, hasStarted }),
})

async function open(admins: ReturnType<typeof admin>[]) {
  http.get.mockResolvedValue({ data: { data: admins } })
  wrapper = mount(TgImageAdminView, {
    global: { plugins: [i18n, ElementPlus], stubs: { RouterLink: RouterLinkStub } },
  })
  await flushPromises()
}

const boxes = () => wrapper!.findAll('.tgia-alerts input')
const warned = () => wrapper!.text().includes(t('admin.botAdmins.nobodyReceives'))

describe('Telegram bot admins: who gets alerts', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    http.get.mockReset()
    http.post.mockReset()
    http.post.mockResolvedValue({ data: { data: { updated: true } } })
  })

  afterEach(() => wrapper?.unmount())

  it('warns while nobody is ticked, and ticks an admin by Telegram user id', async () => {
    await open([admin(111, false), admin(222, false)])
    expect(warned()).toBe(true)

    await boxes()[1].setValue(true)
    await flushPromises()
    expect(http.post).toHaveBeenCalledWith(ApiRoute.TG_IMG.ADMIN.RECEIVES_ALERTS, {
      telegramUserId: 222,
      receivesAlerts: true,
    })
    expect((boxes()[1].element as HTMLInputElement).checked).toBe(true)
    expect(warned()).toBe(false)
  })

  it('leaves the box as it was when saving fails', async () => {
    http.post.mockRejectedValue(new Error('500'))
    await open([admin(111, false)])
    await boxes()[0].setValue(true)
    await flushPromises()
    expect((boxes()[0].element as HTMLInputElement).checked).toBe(false)
    expect(warned()).toBe(true)
  })

  it('keeps warning while the only ticked admins never sent /start, and says who', async () => {
    await open([admin(111, true, false), admin(222, false)])
    expect(warned()).toBe(true)
    const marked = wrapper!
      .findAll('.tgia-card')
      .map((card) => card.find('.tgia-not-started').exists())
    expect(marked).toEqual([true, false])

    await boxes()[1].setValue(true)
    await flushPromises()
    expect(warned()).toBe(false)
  })

  it('warns when there are no admins at all', async () => {
    await open([])
    expect(warned()).toBe(true)
  })

  it('shows no box and no warning for a server without the tick box', async () => {
    await open([admin(111)])
    expect(boxes()).toHaveLength(0)
    expect(warned()).toBe(false)
  })

  it('removes only the admin whose button was pressed', async () => {
    await open([admin(111, true), admin(222, false)])
    http.post.mockResolvedValue({ data: { data: { removed: true } } })
    await wrapper!.findAll('.tgia-card-right button')[0].trigger('click')
    await flushPromises()
    expect(http.post).toHaveBeenCalledWith(ApiRoute.TG_IMG.ADMIN.REMOVE, { telegramUserId: 111 })
    expect(wrapper!.findAll('.tgia-uid').map((uid) => uid.text())).toEqual(['222'])
  })
})
