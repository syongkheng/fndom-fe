import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import type { SiteConfig, SiteLink } from '@shared/site'
import { usePermission } from '@shared/composables/usePermission'
import { useAuthenticationStore } from '@shared/stores/authentication'
import { useAnalyticsStore } from '@/stores/analytics'

const WORKBENCH: SiteLink = { key: 'workbench', labelKey: 'nav.workbench', path: '/' }
// the house planner and expense tracking are sites of their own (apps/house, apps/budget)
const HOUSE: SiteLink = { key: 'house', labelKey: 'nav.house', path: 'https://house.awense.com' }
const BUDGET: SiteLink = { key: 'budget', labelKey: 'nav.budget', path: 'https://budget.awense.com' }
const CAMERA: SiteLink = { key: 'camera', labelKey: 'nav.camera', path: '/camera' }
const ANALYTICS: SiteLink = { key: 'analytics', labelKey: 'nav.analytics', path: '/analytics' }
const ADMIN: SiteLink = { key: 'admin', labelKey: 'nav.admin', path: '/admin' }

/** awense.com */
export const mainSite: SiteConfig = {
  taglineKey: 'footer.tagline',
  useLinks() {
    const { isAuthenticated } = storeToRefs(useAuthenticationStore())
    const { hasModuleAccess } = usePermission()
    // Analytics is offered to anyone with at least one dashboard (owner or granted viewer).
    const { systems } = storeToRefs(useAnalyticsStore())

    return computed(() => {
      const signedIn = isAuthenticated.value
      const admin = hasModuleAccess('SYSTEM', 5)
      // the two hero modules first, then account-level tools
      return {
        header: [
          WORKBENCH,
          HOUSE,
          ...(signedIn ? [BUDGET, CAMERA] : []),
          ...(signedIn && systems.value.length > 0 ? [ANALYTICS] : []),
          ...(admin ? [ADMIN] : []),
        ],
        modules: [HOUSE, BUDGET, ...(admin ? [ADMIN] : [])],
      }
    })
  },
  menu: [],
  tabs: [
    { ...WORKBENCH, icon: 'lantern' },
    { ...HOUSE, icon: 'home' },
  ],
  general: [{ key: 'home', labelKey: 'footer.links.home', path: '/' }],
  // Load the analytics dashboards this user can see (drives the "Analytics" nav link);
  // clear them on logout so the next account doesn't inherit the list.
  onAuthChange(signedIn) {
    const analytics = useAnalyticsStore()
    if (signedIn) analytics.loadSystems(true)
    else analytics.reset()
  },
}
