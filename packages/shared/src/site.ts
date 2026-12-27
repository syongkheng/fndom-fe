import { inject, type ComputedRef, type InjectionKey } from 'vue'

export interface SiteLink {
  key: string
  labelKey: string
  /** A page of this app, or the full address of another site. */
  path: string
}

export interface SiteTab extends SiteLink {
  icon: string
}

/**
 * What one site puts into the shared shell: its name, and the links in the header, menu, tab bar and
 * footer. Each app provides its own in main.ts.
 */
export interface SiteConfig {
  /** The folder under /brand/ with this site's icons. */
  brand: 'main' | 'house' | 'wedding' | 'budget' | 'admin'
  /** Locale key of the site's name. Without one the header and footer show the AWENSE wordmark. */
  nameKey?: string
  /** Locale key of the line under the footer's brand. */
  taglineKey?: string
  /**
   * What this visitor can see: the `header` links (also the numbered phone-menu entries) and the
   * footer's "modules" column. Called from setup(), so it may use stores and composables.
   */
  useLinks: () => ComputedRef<{ header: SiteLink[]; modules: SiteLink[] }>
  /** Unnumbered entries added to the menu. */
  menu: SiteLink[]
  /**
   * The menu button normally shows on narrow screens only. Set this to keep it on wide ones too: for a
   * site whose main page hides the footer, so that the menu is the way to its `menu` entries.
   */
  menuAlways?: boolean
  /** Phone tab bar; an empty list hides it. */
  tabs: SiteTab[]
  /** Links above Profile and Privacy in the footer's "general" column. */
  general: SiteLink[]
  /** Runs when someone signs in or out. */
  onAuthChange?: (signedIn: boolean) => void
}

export const SITE: InjectionKey<SiteConfig> = Symbol('site')

export function useSite(): SiteConfig {
  const site = inject(SITE)
  if (!site) throw new Error('No site config: the app has to provide(SITE, ...) in its main.ts')
  return site
}
