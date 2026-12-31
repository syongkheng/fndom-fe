import { useToast } from '@shared/composables/useToast'
import { computed, reactive, ref } from 'vue'
import { defineStore } from 'pinia'
import { type FormInstance } from 'element-plus'
import { ApiRoute } from '@shared/constants/ApiRoute'
import HttpClient from '@shared/interceptors/HttpClient'
import type { LoginForm } from '@shared/interfaces/forms/LoginForm.model'
import { getLoginFormRules } from '@shared/validations/LoginFormRules'
import { getRegisterFormRules } from '@shared/validations/RegisterFormRules'
import { isPasswordValid } from '@shared/utilities/PasswordUtils'
import { PRIVACY_POLICY_VERSION } from '@shared/constants/Privacy'
import type { AxiosError } from 'axios'
import type { DeletionGuestbook } from '@shared/interfaces/AccountDeletion.model'
import { i18n } from '@shared/i18n'
import { Analytics } from '@shared/analytics/events'
import { StorageKey, StorageUtils } from '@shared/utilities/StorageUtils'

const t = (key: string) => i18n.global.t(key)
const isNetworkError = (err: AxiosError) => !err.response && !!err.request
const HTTP_TOO_MANY_REQUESTS = 429

export const useAuthenticationStore = defineStore('authentication', () => {
  const isAuthenticated = ref(false)
  const turnOffAdminFeatures = ref(false)
  const authenticationStep = ref<'email' | 'register' | 'login' | 'verify'>('email')
  const formRef = ref<FormInstance>()
  const loading = ref(false)
  const registerError = ref('')
  const redirectAfterLogin = ref(true)
  /** Whether this account has agreed to the privacy policy. null = not known (signed out, or an older server). */
  const consented = ref<boolean | null>(null)
  /** Create account was pressed without the tick. */
  const consentMissing = ref(false)

  /** Takes `consented` from a session answer. */
  const readConsent = (session?: { consented?: unknown }) => {
    consented.value = typeof session?.consented === 'boolean' ? session.consented : null
  }

  const userProfile = ref({ username: '', roles: [] as string[] })

  const setRedirectAfterLogin = (value: boolean) => {
    redirectAfterLogin.value = value
  }

  const form = reactive<LoginForm>({
    email: '',
    username: '',
    password: '',
    verifyCode: '',
    consent: false,
  })

  const rules = computed(() => getLoginFormRules(t))
  const registerRules = computed(() => getRegisterFormRules(form, t))

  const resetForm = () => {
    form.email = ''
    form.username = ''
    form.password = ''
    form.verifyCode = ''
    form.consent = false
    consentMissing.value = false
    authenticationStep.value = 'email'
    registerError.value = ''
  }

  // ── Preflight ────────────────────────────────────────────────────────────────
  /**
   * true = account exists, false = new email; null = stay on the email step with the error shown
   * (invalid email format, network error, rate limited 429, unexpected failure).
   */
  const handleAuthenticate = async (): Promise<boolean | null> => {
    loading.value = true
    registerError.value = ''
    let stayOnEmailStep = false
    try {
      if (!form.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
        registerError.value = t('auth.errors.invalid_email_format')
        return null
      }
      const res = await HttpClient.post(ApiRoute.AUTHENTICATE.PREFLIGHT, {
        email: form.email,
        system: 'fnd',
      }).catch((err: AxiosError) => {
        if (isNetworkError(err)) {
          registerError.value = t('auth.errors.network')
          stayOnEmailStep = true
        }
        // preflightLimiter (30 / 15 min per IP): not "no account", so don't move to the register step.
        else if (err.response?.status === HTTP_TOO_MANY_REQUESTS) {
          registerError.value = t('auth.errors.too_many_attempts')
          stayOnEmailStep = true
        }
        // Any other failure (400, 500 e.g. a DB outage) says nothing about whether the account exists.
        else {
          registerError.value = t('auth.errors.unknown')
          stayOnEmailStep = true
        }
        return null
      })
      if (stayOnEmailStep) return null
      return res?.data?.data?.exist ?? false
    } catch {
      registerError.value = t('auth.errors.unknown')
      return null
    } finally {
      loading.value = false
    }
  }

  // ── Login ────────────────────────────────────────────────────────────────────
  const handleLogin = async (): Promise<boolean> => {
    loading.value = true
    registerError.value = ''
    try {
      const res = await HttpClient.post(ApiRoute.AUTHENTICATE.LOGIN, {
        email: form.email,
        password: form.password,
        system: 'fnd',
      }).catch((err: AxiosError) => {
        if (isNetworkError(err)) {
          registerError.value = t('auth.errors.network')
          return null
        }
        const code = (err.response?.data as any)?.data?.code
        if (code === 'email_not_verified') {
          authenticationStep.value = 'verify'
          registerError.value = t('auth.errors.email_not_verified')
        } else if (code === 'invalid_login_credentials' || code === 'token_expired') {
          registerError.value = t('auth.errors.invalid_login_credentials')
        } else {
          registerError.value = t('auth.errors.invalid_login_credentials')
        }
        return null
      })
      if (!res) return false

      useToast().success(t('auth.success.login'))
      readConsent(res.data?.data)
      isAuthenticated.value = true
      Analytics.authLogin()
      return true
    } catch {
      registerError.value = t('auth.errors.login_failed')
      return false
    } finally {
      loading.value = false
    }
  }

  // ── Register ─────────────────────────────────────────────────────────────────
  const handleRegister = async (): Promise<boolean> => {
    loading.value = true
    registerError.value = ''
    try {
      if (form.username.trim().length < 3) {
        registerError.value = t('auth.validation.username_min')
        return false
      }
      if (!isPasswordValid(form.password)) {
        registerError.value = t('auth.validation.password_requirements')
        return false
      }
      consentMissing.value = !form.consent
      if (consentMissing.value) return false
      const res = await HttpClient.post(ApiRoute.AUTHENTICATE.REGISTER, {
        username: form.username.trim(),
        email: form.email,
        password: form.password,
        system: 'fnd',
        consentVersion: PRIVACY_POLICY_VERSION,
      }).catch((err: AxiosError) => {
        if (isNetworkError(err)) {
          registerError.value = t('auth.errors.network')
          return null
        }
        const data = err.response?.data as any
        const code = data?.data?.code
        if (code === 'email_already_registered') {
          registerError.value = t('auth.errors.email_already_registered')
        } else if (code === 'username_already_taken') {
          registerError.value = t('auth.errors.username_already_taken')
        } else if (code === 'weak_password') {
          registerError.value = t('auth.errors.weak_password')
        } else if (code === 'consent_required') {
          registerError.value = t('consent.stale')
        } else if (code === 'registration_failed') {
          registerError.value = t('auth.errors.registration_failed')
        } else if (code?.startsWith('invalid_request_')) {
          const field = code.replace('invalid_request_', '')
          const key = `auth.errors.invalid_request_${field}`
          registerError.value = i18n.global.te(key)
            ? t(key)
            : t('auth.errors.invalid_request_generic')
        } else {
          registerError.value = t('auth.errors.registration_failed')
        }
        return null
      })
      if (!res) return false

      authenticationStep.value = 'verify'
      useToast().success(t('auth.success.register'))
      Analytics.authRegister()
      return true
    } catch {
      registerError.value = t('auth.errors.registration_failed')
      return false
    } finally {
      loading.value = false
    }
  }

  // ── Email verification ────────────────────────────────────────────────────────
  const handleVerifyEmail = async (): Promise<boolean> => {
    loading.value = true
    registerError.value = ''
    try {
      if (!/^\d{6}$/.test(form.verifyCode)) {
        registerError.value = t('auth.errors.invalid_otp_format')
        return false
      }
      const res = await HttpClient.post(ApiRoute.AUTHENTICATE.VERIFY_EMAIL, {
        email: form.email,
        system: 'fnd',
        code: form.verifyCode,
        // Backend checks the account's password too (both paths into the verify
        // step, register and login, leave it in the form)
        password: form.password,
      }).catch((err: AxiosError) => {
        if (isNetworkError(err)) {
          registerError.value = t('auth.errors.network')
          return null
        }
        const code = (err.response?.data as any)?.data?.code
        if (code === 'invalid_login_credentials') {
          registerError.value = t('auth.errors.invalid_login_credentials')
        } else if (code === 'code_expired') {
          registerError.value = t('auth.errors.code_expired')
        } else if (code === 'max_verify_attempts') {
          registerError.value = t('auth.errors.max_verify_attempts')
        } else {
          registerError.value = t('auth.errors.verify_failed')
        }
        return null
      })
      if (!res) return false

      useToast().success(t('auth.success.verified'))
      readConsent(res.data?.data)
      isAuthenticated.value = true
      Analytics.authVerified()
      return true
    } catch {
      registerError.value = t('auth.errors.verify_failed')
      return false
    } finally {
      loading.value = false
    }
  }

  // ── Resend code ───────────────────────────────────────────────────────────────
  const handleResendCode = async () => {
    // Dev: skip the real send — backend accepts a fixed 111111 code instead
    if (import.meta.env.DEV) {
      useToast().info(t('auth.verify.devHint'))
      return
    }
    try {
      await HttpClient.post(ApiRoute.AUTHENTICATE.RESEND_VERIFY, {
        email: form.email,
        system: 'fnd',
      })
      useToast().success(t('auth.success.resent'))
    } catch (err) {
      const e = err as AxiosError
      useToast().error(isNetworkError(e) ? t('auth.errors.network') : t('auth.errors.resend_failed'))
    }
  }

  // ── Consent (accounts made before it was recorded) ───────────────────────────
  /** Records it; returns the message key of what went wrong. */
  const recordConsent = async (): Promise<string | null> => {
    try {
      await HttpClient.post(ApiRoute.AUTHENTICATE.CONSENT, {
        consentVersion: PRIVACY_POLICY_VERSION,
      })
      consented.value = true
      return null
    } catch (err) {
      const e = err as AxiosError<{ data?: { code?: string } }>
      if (isNetworkError(e)) return 'auth.errors.network'
      return e.response?.data?.data?.code === 'consent_required'
        ? 'consent.stale'
        : 'auth.errors.unknown'
    }
  }

  const updateUsernameInStore = (newUsername: string) => {
    userProfile.value = { ...userProfile.value, username: newUsername }
  }

  /** Forgets who was signed in, on this page only. */
  const clearSession = () => {
    isAuthenticated.value = false
    consented.value = null
    userProfile.value = { username: '', roles: [] }
  }

  const handleLogout = () => {
    Analytics.authLogout()
    clearSession()
    useToast().success(t('auth.success.logged_out'))
    // Best-effort — clears the httpOnly cookies server-side; local state above already reflects logout
    HttpClient.post(ApiRoute.AUTHENTICATE.LOGOUT, {}).catch(() => {})
  }

  // ── Account deletion ─────────────────────────────────────────────────────────
  /** What deleting would reach; null when it could not be found out. */
  const checkAccountDeletion = async (): Promise<DeletionGuestbook[] | null> => {
    try {
      const res = await HttpClient.get(ApiRoute.PROFILE.DELETE_ACCOUNT_CHECK)
      const guestbooks = res.data?.data?.guestbooks
      return Array.isArray(guestbooks) ? guestbooks : null
    } catch {
      return null
    }
  }

  /** Message key of why a deletion step failed. */
  const deletionFailure = (err: unknown): string => {
    const e = err as AxiosError<{ data?: { code?: string } }>
    if (isNetworkError(e)) return 'auth.errors.network'
    const code = e.response?.data?.data?.code
    const known: Record<string, string> = {
      invalid_login_credentials: 'wrongPassword',
      invalid_request_password: 'wrongPassword',
      invalid_step_up_code: 'wrongCode',
      invalid_request_code: 'wrongCode',
      code_expired: 'codeExpired',
      max_verify_attempts: 'codeTooManyTries',
      step_up_cooldown: 'cooldown',
      step_up_send_failed: 'sendFailed',
      no_verified_email: 'noEmail',
      forbidden_access: 'ownerBlocked',
    }
    if (code && known[code]) return `profile.delete.${known[code]}`
    return e.response?.status === HTTP_TOO_MANY_REQUESTS
      ? 'profile.delete.tooMany'
      : 'profile.delete.failed'
  }

  /** The first step: the server checks the password and emails the code. */
  const requestDeletionCode = async (
    password: string,
  ): Promise<{ resendInSeconds: number } | { errorKey: string }> => {
    try {
      const res = await HttpClient.post(ApiRoute.PROFILE.DELETE_ACCOUNT_CODE, { password })
      return { resendInSeconds: res.data?.data?.resendInSeconds ?? 60 }
    } catch (err) {
      return { errorKey: deletionFailure(err) }
    }
  }

  /**
   * Deletes the account; returns the message key of what went wrong. The server ends the session itself,
   * so no logout call and no sign-out event: either would tie this browser to the deleted account again.
   */
  const deleteAccount = async (password: string, code: string): Promise<string | null> => {
    try {
      await HttpClient.post(ApiRoute.PROFILE.DELETE_ACCOUNT, { password, code })
    } catch (err) {
      return deletionFailure(err)
    }
    StorageUtils.remove(StorageKey.SS_API_KEY)
    StorageUtils.resetVisitorSessionId()
    resetForm()
    clearSession()
    return null
  }

  return {
    checkAccountDeletion,
    requestDeletionCode,
    deleteAccount,
    isAuthenticated,
    userProfile,
    turnOffAdminFeatures,
    authenticationStep,
    formRef,
    form,
    rules,
    registerRules,
    resetForm,
    handleAuthenticate,
    handleLogin,
    handleRegister,
    handleVerifyEmail,
    handleResendCode,
    handleLogout,
    updateUsernameInStore,
    registerError,
    loading,
    setRedirectAfterLogin,
    redirectAfterLogin,
    consented,
    consentMissing,
    readConsent,
    recordConsent,
  }
})
