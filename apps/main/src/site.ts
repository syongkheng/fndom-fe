import { computed } from 'vue'
import { storeToRefs } from 'pinia'
import type { SiteConfig, SiteLink } from '@shared/site'
import { useAuthenticationStore } from '@shared/stores/authentication'

const WORKBENCH: SiteLink = { key: 'workbench', labelKey: 'nav.workbench', path: '/' }
// the house planner and expense tracking are sites of their own (apps/house, apps/budget)
const WEDDING: SiteLink = { key: 'wedding', labelKey: 'nav.wedding', path: 'https://wedding.awense.com' }
const HOUSE: SiteLink = { key: 'house', labelKey: 'nav.house', path: 'https://house.awense.com' }
const BUDGET: SiteLink = { key: 'budget', labelKey: 'nav.budget', path: 'https://budget.awense.com' }
const CAMERA: SiteLink = { key: 'camera', labelKey: 'nav.camera', path: '/camera' }

/** awense.com */
export const mainSite: SiteConfig = {
  brand: 'main',
  taglineKey: 'footer.tagline',
  useLinks() {
    const { isAuthenticated } = storeToRefs(useAuthenticationStore())

    return computed(() => ({
      // the two hero modules first, then account-level tools
      header: [WORKBENCH, HOUSE, ...(isAuthenticated.value ? [BUDGET, CAMERA] : [])],
      modules: [WEDDING, HOUSE, BUDGET],
    }))
  },
  menu: [],
  tabs: [
    { ...WORKBENCH, icon: 'lantern' },
    { ...HOUSE, icon: 'home' },
  ],
  general: [{ key: 'home', labelKey: 'footer.links.home', path: '/' }],
}
