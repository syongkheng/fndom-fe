import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import { i18n } from '@/i18n'
import { useHouseFacingStore } from '@/stores/houseFacing'
import { useHouseInsightsStore } from '@/stores/houseInsights'
import InsightsPanel from '../InsightsPanel.vue'

const t = (key: string) => i18n.global.t(key)
let wrapper: VueWrapper | undefined

function openPanel() {
  const insights = useHouseInsightsStore()
  insights.open = true
  wrapper = mount(InsightsPanel, { global: { plugins: [i18n] } })
  return { insights, facing: useHouseFacingStore(), page: wrapper }
}

const tab = (name: string) =>
  wrapper!
    .findAll('.tabs button')
    .find((b) => b.text() === t(`house.fengshui.tabs.${name}`))!

describe('feng shui and sun panel', () => {
  beforeEach(() => {
    localStorage.clear()
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
  })
  afterEach(() => wrapper?.unmount())

  it('says it is for interest only, and starts with no direction chosen', () => {
    const { page } = openPanel()
    expect(page.text()).toContain('For interest only, not advice.')
    const selects = page.findAll('select').map((s) => (s.element as HTMLSelectElement).value)
    expect(selects).toEqual(['', '', ''])
    expect(tab('layout').attributes('disabled')).toBeUndefined()
    expect(tab('mansions').attributes('disabled')).toBeDefined()
    expect(tab('sun').attributes('disabled')).toBeDefined()
    expect(page.text()).toContain(t('house.fengshui.facing.first'))
    // the layout checks need no direction
    expect(page.find('[data-check="mainWindow"]').exists()).toBe(true)
  })

  it('opens the other tabs once the visitor says which way the flat faces', async () => {
    const { page, facing } = openPanel()
    const [block] = page.findAll('select')
    await block.setValue('28A')
    const unit = page.findAll('select')[1]
    await unit.setValue('209')
    expect(facing.mirrored).toBe(true)
    expect(page.find('.result p').text()).toBe('Faces South-west (207°), mirror image')

    await tab('mansions').trigger('click')
    expect(page.find('.sitting').text()).toContain('sits North-east')
    await tab('sun').trigger('click')
    expect(page.find('input[type="range"]').exists()).toBe(true)

    await page.find('.result button').trigger('click')
    expect(facing.choice).toBeNull()
    expect(page.find('input[type="range"]').exists()).toBe(false)
  })

  /** What each list of the chooser shows as picked; nothing at all would be a blank box. */
  const shown = () =>
    wrapper!.findAll<HTMLSelectElement>('.facing select').map(({ element }) => {
      const picked = element.options[element.selectedIndex]
      return picked?.textContent?.trim()
    })
  const prompts = () =>
    ['blockPrompt', 'unitPrompt', 'directionPrompt'].map((key) => t(`house.fengshui.facing.${key}`))
  const box = (nth: number) => wrapper!.findAll<HTMLInputElement>('.facing .check input')[nth]

  it('keeps a choice or a prompt showing in every list', async () => {
    const { page, facing } = openPanel()
    expect(shown()).toEqual(prompts())
    await page.findAll('select')[0].setValue('28A')
    await page.findAll('select')[1].setValue('209')

    // now set by hand, with the unit's direction, which is none of the eight points
    await box(0).setValue(false)
    expect(facing.choice).toMatchObject({ kind: 'manual', bearing: 207, mirrored: false })
    expect(shown()).toEqual([...prompts().slice(0, 2), 'South-west (207°)'])

    await page.find('.result button').trigger('click')
    await nextTick()
    expect(shown()).toEqual(prompts())
  })

  it('asks about the main bedroom’s side window, and starts from the unit’s answer', async () => {
    const { page, facing } = openPanel()
    expect(box(1).element.checked).toBe(true)
    expect(page.findAll('.facing .check')[1].text()).toBe('Side window in the main bedroom')

    await page.findAll('select')[0].setValue('28A')
    await page.findAll('select')[1].setValue('209')
    expect(box(1).element.checked).toBe(false)
    await box(1).setValue(true)
    expect(facing.choice).toMatchObject({ kind: 'manual', bearing: 207, sideWindow: true })
  })

  it('names the room whose window the sun faces, even where it only lights a wall', async () => {
    const { facing, insights } = openPanel()
    facing.setBearing(0)
    insights.tab = 'sun'
    insights.month = 3
    insights.hour = 8
    await nextTick()
    expect(wrapper!.text()).toContain('Sun comes in through: Main bedroom.')
    expect(insights.patches).toEqual([])

    await box(1).setValue(false)
    expect(wrapper!.text()).toContain('No direct sun through your windows at this time.')
  })

  it('calls a person’s group 命 and a home’s 宅 in Chinese', async () => {
    i18n.global.locale.value = 'zh'
    const { page, facing } = openPanel()
    facing.setBearing(180)
    await nextTick()
    await tab('mansions').trigger('click')
    expect(page.find('.sitting').text()).toContain('宅')
    await page.find('.year input').setValue('1987')
    await page.findAll('.personal input[type="radio"]')[1].setValue(true)
    const number = () => page.find('.personal .number').text()
    expect(number()).toContain('西四命')
    await page.find('.personal input[type="checkbox"]').setValue(true)
    expect(number()).toContain('东四命')
    expect(number()).not.toContain('宅')
  })

  it('works out personal directions without storing or sending them', async () => {
    const stored = vi.spyOn(Storage.prototype, 'setItem')
    const sent = vi.fn()
    vi.stubGlobal('fetch', sent)
    const xhr = vi.spyOn(XMLHttpRequest.prototype, 'send')
    const address = window.location.href

    const { page, facing } = openPanel()
    facing.setBearing(180)
    await nextTick()
    await tab('mansions').trigger('click')
    await nextTick()
    stored.mockClear()

    await page.find('.year input').setValue('1987')
    await page.findAll('.personal input[type="radio"]')[1].setValue(true)
    await page.find('.personal input[type="checkbox"]').setValue(true)
    // born before Li Chun 1987 counts as 1986: a woman's number is 1
    expect(page.find('.personal .number').text()).toBe('Your number is 1, Kan (坎): East group.')

    expect(stored).not.toHaveBeenCalled()
    expect(sent).not.toHaveBeenCalled()
    expect(xhr).not.toHaveBeenCalled()
    expect(window.location.href).toBe(address)
    expect(page.find('.personal form').exists()).toBe(false)

    // and it is gone once the tab is left
    await tab('sun').trigger('click')
    await tab('mansions').trigger('click')
    expect((page.find('.year input').element as HTMLInputElement).value).toBe('')
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  it('closes from its button and with Escape', async () => {
    const { page, insights } = openPanel()
    await page.find('.close').trigger('click')
    expect(insights.open).toBe(false)
    insights.open = true
    await page.find('aside').trigger('keydown', { key: 'Escape' })
    expect(insights.open).toBe(false)
  })
})
