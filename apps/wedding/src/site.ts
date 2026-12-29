import { computed } from 'vue'
import type { SiteConfig } from '@shared/site'
import { useGuestbookAdminStore } from '@/stores/guestbookAdmin'

/** wedding.awense.com: only the guestbook, so there is nothing else to link to. */
export const weddingSite: SiteConfig = {
  brand: 'wedding',
  nameKey: 'wedding.name',
  useLinks: () => computed(() => ({ header: [], modules: [] })),
  menu: [{ key: 'privacy', labelKey: 'footer.links.privacy', path: '/privacy' }],
  tabs: [],
  general: [],
  onAuthChange: (signedIn) => {
    if (!signedIn) useGuestbookAdminStore().lock()
  },
}
