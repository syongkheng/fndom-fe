/** Whether a nav link points at another site: a full address, which the router can't open. */
export const isExternalPath = (path: string) => /^https?:\/\//.test(path)

/** Whether a nav link to `path` is the current section. Home only matches itself. */
export const isActivePath = (current: string, path: string) =>
  path === '/' ? current === '/' : current === path || current.startsWith(`${path}/`)
