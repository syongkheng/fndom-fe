import { computed } from 'vue'
import type { SiteConfig, SiteLink } from '@shared/site'

const AWENSE: SiteLink = { key: 'awense', labelKey: 'footer.links.awense', path: 'https://awense.com' }

/** house.awense.com: the floor planner. It fills the screen, so there is no tab bar and no header links. */
export const houseSite: SiteConfig = {
  brand: 'house',
  nameKey: 'house.name',
  useLinks: () => computed(() => ({ header: [], modules: [] })),
  // the planner hides the footer, so the way back to awense.com is in the menu, on every screen
  menu: [
    { key: 'about', labelKey: 'house.landing.menu', path: '/about' },
    { key: 'railGreen', labelKey: 'house.railGreen.menu', path: '/rail-green' },
    { key: 'privacy', labelKey: 'footer.links.privacy', path: '/privacy' },
    AWENSE,
  ],
  menuAlways: true,
  tabs: [],
  general: [AWENSE],
}
