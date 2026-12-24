import { onUnmounted } from 'vue'
import { useRouter } from 'vue-router'
import { Analytics } from '@/analytics/events'
import { redactPath } from '@/utilities/guestbook/redact'

export function usePageTracking() {
  const router = useRouter()
  const stop = router.afterEach((to) => {
    const path = redactPath(to.path)
    Analytics.pageView(path, String(to.name ?? path))
  })
  onUnmounted(stop)
}
