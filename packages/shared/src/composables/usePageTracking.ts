import { onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { Analytics } from '@shared/analytics/events'
import { redactPath } from '@shared/utilities/redact'

export function usePageTracking() {
  const router = useRouter()
  const stop = router.afterEach((to) => {
    // Guestbook pages send no analytics: a whole venue shares one address, and the server's per-IP
    // allowance is also what the organiser's sign-in check draws on.
    if (to.meta.bare) return
    const path = redactPath(to.path)
    Analytics.pageView(path, String(to.name ?? path))
  })
  onUnmounted(stop)
}
