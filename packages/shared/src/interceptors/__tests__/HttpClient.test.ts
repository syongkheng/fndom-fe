import { describe, it, expect, beforeEach } from 'vitest'
import { AxiosError, type InternalAxiosRequestConfig } from 'axios'
import { createPinia, setActivePinia } from 'pinia'
import { useToast } from '@shared/composables/useToast'
import { i18n } from '@shared/i18n'
import HttpClient from '../HttpClient'

/** A request the server answers with `status`, and the reference header when given. */
function fail(status: number, reference?: string) {
  return HttpClient.get('/anything', {
    adapter: (config: InternalAxiosRequestConfig) =>
      Promise.reject(
        new AxiosError('failed', 'ERR', config, null, {
          status,
          statusText: '',
          config,
          data: {},
          headers: reference ? { 'x-request-id': reference } : {},
        }),
      ),
  })
}

const { toasts, dismiss } = useToast()
const messages = () => toasts.value.map((toast) => toast.message)

describe('HttpClient server errors', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    i18n.global.locale.value = 'en'
    for (const toast of [...toasts.value]) dismiss(toast.id)
  })

  it.each([
    ['en', 'Reference: req_0a1b2c3d4e5f'],
    ['zh', '参考编号：req_0a1b2c3d4e5f'],
  ] as const)(
    'shows the reference of a 5xx (%s), and still fails the request',
    async (lang, text) => {
      i18n.global.locale.value = lang
      await expect(fail(500, 'req_0a1b2c3d4e5f')).rejects.toBeInstanceOf(AxiosError)
      expect(messages()).toEqual([text])
    },
  )

  it('keeps one reference toast, the newest', async () => {
    await expect(fail(500, 'req_first')).rejects.toThrow()
    await expect(fail(502, 'req_second')).rejects.toThrow()
    expect(messages()).toEqual(['Reference: req_second'])
  })

  it('shows none for a 4xx, or a server that sends no reference', async () => {
    await expect(fail(404, 'req_0a1b2c3d4e5f')).rejects.toThrow()
    await expect(fail(500)).rejects.toThrow()
    expect(messages()).toEqual([])
  })
})
