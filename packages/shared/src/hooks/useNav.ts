import { useAuthenticationStore } from '@shared/stores/authentication'
import { useRouter } from 'vue-router'
import type { RouteLocationRaw } from 'vue-router'

export function useNav() {
  const router = useRouter()

  const redirectTo = (
    route: RouteLocationRaw | URL | string,
    options: {
      replace?: boolean
      newTab?: boolean
      query?: Record<string, string>
      hash?: string
    } = {},
  ) => {
    const { replace = false, newTab = false, query, hash } = options

    let queryString = ''
    if (query) {
      const params = new URLSearchParams(query)
      queryString = `?${params.toString()}`
    }

    if (hash) {
      queryString += (queryString ? '&' : '?') + `#${hash}`
    }

    // Handle external URLs
    if (typeof route === 'string' && (route.startsWith('http') || route.startsWith('//'))) {
      return handleExternalUrl(route, newTab)
    }

    // Handle internal URLs in new tab
    if (newTab) {
      const resolved = router.resolve(route)
      const fullPath = resolved.href + queryString // Append query string
      return window.open(fullPath, '_blank')
    }

    // Handle internal URLs without opening in a new tab
    let finalRoute = ''
    if (typeof route === 'string') {
      finalRoute = route
    } else if ('path' in route) {
      finalRoute = route.path ?? ''
    }

    const routeWithQuery = finalRoute + queryString

    const navigate = replace ? router.replace : router.push
    return navigate(routeWithQuery)
  }

  // For a link at the foot of a long page: what a signed-out visitor opens starts at its top. Signed out
  // only: after a jump by script, Back cannot return you to your place on a page that has to load its
  // data again. A router `scrollBehavior` loses that place on every such page, so there is none.
  const redirectToTop = async (path: string) => {
    await redirectTo(path)
    // another site loads by itself
    if (path.startsWith('/') && !useAuthenticationStore().isAuthenticated) window.scrollTo(0, 0)
  }

  const handleExternalUrl = (url: string, newTab: boolean) => {
    if (newTab) {
      window.open(url, '_blank')
    } else {
      window.location.href = url
    }
  }

  const redirectToRegister = (options = {}) => redirectTo('/register', options)

  const redirectToLogin = () => redirectTo('/login')

  const refreshPage = () => {
    window.location.reload()
  }

  const redirectToLanding = () => {
    redirectTo('/')
  }

  const redirectToDashboard = () => {
    redirectTo('/')
  }

  const redirectToUnauthorized = () => {
    redirectTo('/404')
  }

  const redirectToProfile = () => {
    redirectTo('/profile')
  }

  const redirectToHabit = () => {
    redirectTo('/habit')
  }

  return {
    refreshPage,
    redirectTo,
    redirectToTop,
    redirectToRegister,
    redirectToLogin,
    redirectToLanding,
    redirectToDashboard,
    redirectToUnauthorized,
    redirectToProfile,
    redirectToHabit,
  }
}
