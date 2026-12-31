import { useToast } from '@shared/composables/useToast'
import axios, { type AxiosError } from 'axios'
import { i18n } from '@shared/i18n'
const t = (key: string, values: Record<string, string> = {}) => i18n.global.t(key, values)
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

/** Long enough to read or copy. */
const REFERENCE_TOAST_MS = 12_000
let referenceToast = 0

/** On a server error, show the reference the owner can look up in the request log. */
function showErrorReference(error: AxiosError) {
  const reference = error.response?.headers?.['x-request-id']
  if ((error.response?.status ?? 0) < 500 || typeof reference !== 'string' || !reference) return
  const toast = useToast()
  // one at a time: a page that keeps retrying would otherwise stack them
  toast.dismiss(referenceToast)
  referenceToast = toast.error(t('toast.errorReference', { reference }), {
    duration: REFERENCE_TOAST_MS,
    action: {
      label: t('common.copy'),
      onClick: async () => {
        try {
          await navigator.clipboard.writeText(reference)
        } catch {
          toast.error(t('toast.copyFailed'))
        }
      },
    },
  })
}

// Response interceptor — handles globally when the server rejects a JWT, and server errors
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
    showErrorReference(error)
    return Promise.reject(error)
  },
)

export default HttpClient
