/** Whether a nav link to `path` is the current section. Home only matches itself. */
export const isActivePath = (current: string, path: string) =>
  path === '/' ? current === '/' : current === path || current.startsWith(`${path}/`)
