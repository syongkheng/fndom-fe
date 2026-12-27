import { computed } from 'vue'
import type { SiteConfig } from '@shared/site'
import { useApplePayStore } from '@/stores/applepay'

/** budget.awense.com: what you spend. Its two pages link to each other, so the header has no links. */
export const budgetSite: SiteConfig = {
  brand: 'budget',
  nameKey: 'budget.name',
  useLinks: () => computed(() => ({ header: [], modules: [] })),
  menu: [{ key: 'privacy', labelKey: 'footer.links.privacy', path: '/privacy' }],
  tabs: [],
  general: [{ key: 'awense', labelKey: 'footer.links.awense', path: 'https://awense.com' }],
  // the next account must not be shown the last one's spending while its own loads
  onAuthChange(signedIn) {
    if (!signedIn) useApplePayStore().reset()
  },
}
