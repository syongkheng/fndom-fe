/** One build serves awense.com and wedding.awense.com; the wedding host shows only the guestbook. */
export const isWeddingHost = (hostname: string, devSite?: string): boolean =>
  hostname.startsWith('wedding.') || devSite === 'wedding'

// On localhost, `VITE_SITE=wedding npx vite` shows the wedding site.
export const IS_WEDDING = isWeddingHost(
  window.location.hostname,
  import.meta.env.DEV ? import.meta.env.VITE_SITE : undefined,
)
