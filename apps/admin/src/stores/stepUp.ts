import { defineStore } from 'pinia'
import { ref } from 'vue'
import HttpClient from '@shared/interceptors/HttpClient'
import { ApiRoute } from '@shared/constants/ApiRoute'
import { useAuthenticationStore } from '@shared/stores/authentication'

/**
 * The emailed code that opens the owner's pages. The token it earns is kept in memory only, on purpose
 * (no storage, no cookie): a reload or a new tab needs a new code.
 */
export const useStepUpStore = defineStore('stepUp', () => {
  const auth = useAuthenticationStore()
  const token = ref('')
  const expiresAt = ref(0)
  /** Whose token it is: another account signing in can't use it. */
  const username = ref('')
  const codeRequested = ref(false)
  /** When another code may be asked for (epoch ms). */
  const resendAt = ref(0)

  /** The token to send, or '' when there is none for this visitor right now. */
  function activeToken(): string {
    const usable = username.value === auth.userProfile.username && Date.now() < expiresAt.value
    return usable ? token.value : ''
  }

  function awaitCode(seconds: number) {
    codeRequested.value = true
    resendAt.value = Date.now() + seconds * 1000
  }

  async function requestCode(): Promise<void> {
    const res = await HttpClient.post(ApiRoute.ADMIN.STEP_UP_REQUEST, {})
    awaitCode(res.data.data.resendInSeconds)
  }

  async function verifyCode(code: string): Promise<void> {
    const asker = auth.userProfile.username
    const res = await HttpClient.post(ApiRoute.ADMIN.STEP_UP_VERIFY, { code })
    // signed out while we waited: keep nothing
    if (!auth.isAuthenticated || auth.userProfile.username !== asker) return
    token.value = res.data.data.token
    expiresAt.value = res.data.data.expiresAt
    username.value = asker
    codeRequested.value = false
  }

  function clear() {
    token.value = ''
    expiresAt.value = 0
    username.value = ''
    codeRequested.value = false
    resendAt.value = 0
  }

  return { codeRequested, resendAt, activeToken, awaitCode, requestCode, verifyCode, clear }
})
