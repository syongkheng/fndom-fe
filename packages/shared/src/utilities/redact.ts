/** Guest links carry the join token in the path; keep it out of analytics. */
export const redactPath = (path: string): string => path.replace(/\/g\/[^/?#]+/, '/g/:token')
