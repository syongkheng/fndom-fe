import type { AxiosError, InternalAxiosRequestConfig } from 'axios'
import type { Router } from 'vue-router'
import HttpClient from '@shared/interceptors/HttpClient'
import { useStepUpStore } from '@/stores/stepUp'

export const STEP_UP_HEADER = 'X-Admin-Step-Up'
const STEP_UP_REQUIRED = 'admin_step_up_required'

/** Whether a request goes to our own API: the token is sent nowhere else. */
function isApiRequest(config: InternalAxiosRequestConfig): boolean {
  const here = window.location.origin
  const api = new URL(HttpClient.defaults.baseURL || '/', here)
  const url = new URL(HttpClient.getUri(config), here)
  return url.origin === api.origin && url.pathname.startsWith(api.pathname.replace(/\/?$/, '/'))
}

/** Sends the step-up token with API requests, and asks for a new code when the API wants one. */
export function installStepUp(router: Router): void {
  HttpClient.interceptors.request.use((config) => {
    const token = useStepUpStore().activeToken()
    if (token && isApiRequest(config)) config.headers.set(STEP_UP_HEADER, token)
    return config
  })

  HttpClient.interceptors.response.use(undefined, (error: AxiosError) => {
    const body = error.response?.data as { data?: { code?: string } } | undefined
    if (error.response?.status === 403 && body?.data?.code === STEP_UP_REQUIRED) {
      useStepUpStore().clear()
      const { meta, name, fullPath } = router.currentRoute.value
      if (meta.ownerOnly && name !== 'unlock') {
        void router.replace({ name: 'unlock', query: { redirect: fullPath } })
      }
    }
    return Promise.reject(error)
  })

  // a page brought back by the browser's Back button still holds its memory: load it afresh
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) window.location.reload()
  })
}
