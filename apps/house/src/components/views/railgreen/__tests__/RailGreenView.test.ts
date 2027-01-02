import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createMemoryHistory, createRouter } from 'vue-router'
import ElementPlus from 'element-plus'
import { i18n } from '@/i18n'

const http = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }))
vi.mock('@shared/interceptors/HttpClient', () => ({ default: http }))

// the model needs WebGL: a stand-in that records what it is told
const model = vi.hoisted(() => ({
  broken: false,
  pick: (_key: { block: string; unit: string }) => {},
  scene: {
    setTheme: vi.fn(),
    setNames: vi.fn(),
    setSun: vi.fn(),
    select: vi.fn(),
    view: vi.fn(),
    zoom: vi.fn(),
    setExplore: vi.fn(),
    dispose: vi.fn(),
  },
}))
vi.mock('@/three/railgreen/scene', () => ({
  createSiteScene: (_host: unknown, _data: unknown, events: { pick: typeof model.pick }) => {
    if (model.broken) throw new Error('no WebGL')
    model.pick = events.pick
    return model.scene
  },
}))

import RailGreenView from '../RailGreenView.vue'
import { useToast } from '@shared/composables/useToast'
import { useHouseFacingStore } from '@/stores/houseFacing'
import { hasUsedPlanner } from '@/utilities/welcome'

let wrapper: VueWrapper | undefined

async function open() {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:p(.*)*', component: { template: '<div />' } }],
  })
  await router.push('/rail-green')
  wrapper = mount(RailGreenView, {
    attachTo: document.body,
    global: { plugins: [i18n, router, ElementPlus] },
  })
  await settle()
  return { page: wrapper, router }
}

async function settle() {
  await flushPromises()
  await vi.dynamicImportSettled()
  await flushPromises()
}

const select = (name: string) => wrapper!.get<HTMLSelectElement>(`select[name="${name}"]`)
const details = () => wrapper!.find('.find .flat')
const furnish = () => wrapper!.get<HTMLButtonElement>('.find .furnish')

async function choose(block: string, unit: string) {
  await select('block').setValue(block)
  await select('unit').setValue(unit)
}

describe('Rail Green page', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    localStorage.clear()
    i18n.global.locale.value = 'en'
    model.broken = false
    for (const call of Object.values(model.scene)) call.mockClear()
  })

  afterEach(() => {
    wrapper?.unmount()
    wrapper = undefined
    document.body.innerHTML = ''
    useToast().toasts.value = []
  })

  it('has all twelve blocks, with none chosen or marked out', async () => {
    const { page } = await open()

    expect(select('block').element.value).toBe('')
    expect(select('unit').element.disabled).toBe(true)
    expect(select('block').findAll('option:not([disabled])').map((o) => o.text())).toHaveLength(12)
    expect(details().exists()).toBe(false)
    expect(page.text()).toContain('No flat chosen yet.')
    expect(model.scene.select).toHaveBeenLastCalledWith(null)
  })

  it('says what a chosen flat is, and shows it on the model', async () => {
    await open()
    await choose('28A', '209')

    const text = details().text()
    expect(text).toContain('Block 28A, unit 209')
    expect(text).toContain('5-room')
    expect(text).toContain('About 113–115\u00a0m²')
    expect(text).toContain('2 to 31')
    expect(text).toContain('South-west (207°)')
    expect(text).toContain('mirror image')
    expect(model.scene.select).toHaveBeenLastCalledWith({ block: '28A', unit: '209' })
  })

  it('takes a flat tapped on the model', async () => {
    await open()
    model.pick({ block: '28A', unit: '211' })
    await settle()

    expect(select('block').element.value).toBe('28A')
    expect(select('unit').element.value).toBe('211')
    expect(details().text()).not.toContain('mirror image')
  })

  it('forgets the unit when the block changes, and closes the details', async () => {
    await open()
    await choose('28A', '209')
    await select('block').setValue('28B')

    expect(details().exists()).toBe(false)
    expect(select('unit').element.value).toBe('')

    await choose('28A', '209')
    await details().get('.close').trigger('click')
    expect(details().exists()).toBe(false)
  })

  it('opens the planner set to a 5-room flat', async () => {
    const { router } = await open()
    await choose('28A', '209')
    await furnish().trigger('click')
    await settle()

    const facing = useHouseFacingStore()
    expect(facing.choice).toEqual({ kind: 'unit', block: '28A', unit: '209' })
    expect(facing.facing).toBe(207)
    expect(facing.mirrored).toBe(true)
    expect(hasUsedPlanner()).toBe(true)
    expect(router.currentRoute.value.path).toBe('/')
    expect(useToast().toasts.value.map((toast) => toast.message)).toEqual([
      'The planner is set to this flat: its windows face South-west.',
    ])
  })

  it('sends a first-time visitor to the planner itself, not the page that explains it', async () => {
    const { page, router } = await open()
    expect(hasUsedPlanner()).toBe(false)

    await page.get('a.open').trigger('click')
    await settle()

    expect(router.currentRoute.value.path).toBe('/')
    expect(hasUsedPlanner()).toBe(true)
  })

  it('has no plan to offer for other flat types, and says so', async () => {
    await open()
    await choose('28A', '201')

    expect(details().text()).toContain('4-room')
    expect(furnish().element.disabled).toBe(true)
    const reason = document.getElementById(furnish().attributes('aria-describedby')!)
    expect(reason?.textContent).toContain('no floor plan')
  })

  it('lists HDB’s figures with their sources', async () => {
    const { page } = await open()

    const rows = page.findAll('tbody tr').map((row) => row.text().replace(/\s+/g, ' '))
    expect(rows).toHaveLength(6)
    expect(rows[4]).toContain('5-room')
    expect(rows[4]).toContain('518')
    expect(rows[4]).toContain('$463,000')
    expect(page.get('tfoot').text()).toContain('1,895')
    expect(page.text()).toContain('39 months')
    expect(page.text()).toContain('48 months')
    expect(page.findAll('a.source').map((a) => a.attributes('href'))).toEqual([
      expect.stringContaining('assets.hdb.gov.sg'),
      expect.stringContaining('www.hdb.gov.sg'),
    ])
  })

  it('moves the sun with the month and the hour', async () => {
    const { page } = await open()
    await select('month').setValue('6')
    await page.get('input[name="hour"]').setValue('13')

    const [sun] = model.scene.setSun.mock.lastCall as [{ altitude: number; azimuth: number }]
    // near noon in June the sun is high in the north
    expect(sun.altitude).toBeGreaterThan(60)
    expect(Math.min(sun.azimuth, 360 - sun.azimuth)).toBeLessThan(20)
    expect(page.text()).toContain('The sun is in the North')
  })

  it('fills the screen to explore, and gives the page back on Escape', async () => {
    const app = Object.assign(document.createElement('div'), { id: 'app' })
    document.body.appendChild(app)
    const { page } = await open()

    await page.get('.explore').trigger('click')
    await settle()
    const stage = document.querySelector('.stage')!
    expect(stage.parentElement).toBe(document.body)
    expect(stage.getAttribute('role')).toBe('dialog')
    expect(model.scene.setExplore).toHaveBeenLastCalledWith(true)
    expect(app.inert).toBe(true)
    expect(document.documentElement.style.overflow).toBe('hidden')

    // a flat chosen on the model shows inside the full screen, not behind it
    model.pick({ block: '28A', unit: '209' })
    await settle()
    expect(stage.querySelector('.flat')).not.toBeNull()
    expect(details().exists()).toBe(false)

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await settle()
    expect(stage.parentElement).not.toBe(document.body)
    expect(app.inert).toBe(false)
    expect(document.documentElement.style.overflow).toBe('')
    expect(details().exists()).toBe(true)
  })

  it('lets go of the page and the model when it is left', async () => {
    await open()
    await wrapper!.get('.explore').trigger('click')
    await settle()

    wrapper!.unmount()
    wrapper = undefined

    expect(document.documentElement.style.overflow).toBe('')
    expect(model.scene.dispose).toHaveBeenCalledOnce()
  })

  it('still answers everything where the model cannot be drawn', async () => {
    model.broken = true
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const { page } = await open()

    expect(page.text()).toContain('This browser can’t draw the 3D model')
    expect(page.find('.explore').exists()).toBe(false)
    // and no other words about a model that is not there
    for (const gone of ['.legend', '.caption']) expect(page.find(gone).exists(), gone).toBe(false)
    expect(page.get('.host').isVisible()).toBe(false)
    expect(page.text()).not.toContain('model here')
    expect(page.text()).not.toContain('on the model')
    expect(page.text()).not.toContain(i18n.global.t('house.railGreen.sun.note'))
    await choose('28A', '209')
    expect(details().text()).toContain('South-west')
    vi.mocked(console.error).mockRestore()
  })

  it('speaks Chinese', async () => {
    i18n.global.locale.value = 'zh'
    const { page } = await open()
    await choose('28A', '209')

    expect(details().text()).toContain('28A 座，单位 209')
    expect(details().text()).toContain('西南（207°）')
    expect(page.text()).toContain('非官方指南')
    expect(model.scene.setNames).toHaveBeenLastCalledWith(
      expect.objectContaining({ road: '兀兰路' }),
    )
  })
})
