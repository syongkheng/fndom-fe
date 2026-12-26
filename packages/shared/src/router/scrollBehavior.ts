import type { RouterScrollBehavior } from 'vue-router'

/**
 * A page reached from the bottom of a long one (the footer's links) opens at the top. Back returns to
 * where you were, and a change of only the query or hash stays put.
 */
export const scrollBehavior: RouterScrollBehavior = (to, from, savedPosition) =>
  savedPosition ?? (to.path === from.path ? false : { top: 0 })
