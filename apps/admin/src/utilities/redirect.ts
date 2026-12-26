/**
 * Where to go after unlocking. Only a path inside this app: anything that could leave it (a full
 * address, '//host', a backslash trick) or loop back to the unlock page becomes '/'.
 */
export function safeRedirect(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return '/'
  // browsers read '\' as '/' and drop tabs and newlines, so neither may appear
  if (/[\\\u0000-\u001f]/.test(value) || /^\/unlock(?![\w-])/i.test(value)) return '/'
  return value
}
