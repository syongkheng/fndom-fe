import { computed } from 'vue'
import type { SiteConfig, SiteLink } from '@shared/site'
import { loadRoles, useOwner } from '@/composables/useOwner'
import { useAnalyticsStore } from '@/stores/analytics'
import { useStepUpStore } from '@/stores/stepUp'
import router from '@/router'

const LOGS: SiteLink = { key: 'logs', labelKey: 'nav.logs', path: '/logs' }
const USERS: SiteLink = { key: 'users', labelKey: 'nav.users', path: '/users' }
const ANALYTICS: SiteLink = { key: 'analytics', labelKey: 'nav.analytics', path: '/analytics' }

/** admin.awense.com: the owner's tools. Nobody else is offered a link to them. */
export const adminSite: SiteConfig = {
  brand: 'admin',
  nameKey: 'admin.name',
  useLinks() {
    const { isOwner } = useOwner()
    return computed(() => {
      const links = isOwner.value ? [LOGS, USERS, ANALYTICS] : []
      return { header: links, modules: links }
    })
  },
  menu: [{ key: 'privacy', labelKey: 'footer.links.privacy', path: '/privacy' }],
  tabs: [],
  general: [{ key: 'awense', labelKey: 'footer.links.awense', path: 'https://awense.com' }],
  onAuthChange(signedIn) {
    if (signedIn) {
      void loadRoles()
      return
    }
    // nothing of the owner's stays on screen or in memory after signing out
    useAnalyticsStore().reset()
    useStepUpStore().clear()
    if (router.currentRoute.value.meta.ownerOnly) void router.replace('/')
  },
}
