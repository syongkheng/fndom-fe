import { useToast } from '@shared/composables/useToast'
import axios, { type AxiosError } from 'axios'
import { i18n } from '@shared/i18n'
const t = (key: string) => i18n.global.t(key)
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useLayoutStateStore } from '@shared/stores/layoutState'

const HttpClient = axios.create({
  baseURL: import.meta.env.VITE_SERVER_BASE_URL,
  withCredentials: true,
})

function getCsrfCookie(): string | null {
  const match = document.cookie.match(/(?:^|; )csrf_token=([^;]*)/)
  return match ? decodeURIComponent(match[1]) : null
}

// Request interceptor
HttpClient.interceptors.request.use(
  (config) => {
    if (config.method && config.method.toUpperCase() !== 'GET') {
      const csrfToken = getCsrfCookie()
      if (csrfToken) config.headers['X-CSRF-Token'] = csrfToken
    }

    return config
  },
  (error) => {
    return Promise.reject(error)
  },
)

// Response interceptor — handles globally when the server rejects a JWT
HttpClient.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    const data = error.response?.data as { status?: string } | undefined
    if (error.response?.status === 401 && data?.status === 'token_invalid') {
      const authStore = useAuthenticationStore()
      if (authStore.isAuthenticated) {
        const layoutStore = useLayoutStateStore()
        authStore.handleLogout()
        useToast().warning(t('toast.sessionExpired'))
        layoutStore.loginDialog.setTrue()
      }
    }
    return Promise.reject(error)
  },
)

export default HttpClient
