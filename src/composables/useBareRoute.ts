import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'

/** True on pages without app chrome. Right from the first paint, before the router has resolved. */
export function useBareRoute() {
  const route = useRoute()
  const router = useRouter()
  return computed(() => {
    // no router (a component mounted on its own, as in unit tests) means the normal chrome
    if (!router) return false
    return route.matched.length
      ? !!route.meta.bare
      : !!router.resolve(window.location.pathname).meta.bare
  })
}
