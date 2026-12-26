import { computed, ref } from 'vue'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useTokenVerification } from '@shared/hooks/useTokenVerification'

const checking = ref(false)

/**
 * Whether the signed-in visitor is the owner. This only decides what to show: the server checks the role
 * on every admin request.
 */
export function useOwner() {
  const auth = useAuthenticationStore()
  const isOwner = computed(
    () => auth.isAuthenticated && auth.userProfile.roles.includes('SYSTEM_R5'),
  )
  return { isOwner, checking }
}

/** Signing in through the dialog brings no roles with it, so ask for them. */
export async function loadRoles(): Promise<void> {
  if (useAuthenticationStore().userProfile.roles.length) return
  checking.value = true
  try {
    await useTokenVerification().verifyToken()
  } finally {
    checking.value = false
  }
}
