import { useRouteGuards } from '@shared/hooks/useRouteGuards'
import { scrollBehavior } from '@shared/router/scrollBehavior'
import { sharedRoutes } from '@shared/router/sharedRoutes'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

// budget.awense.com: what you spend. '/' must stay public, because the guards send signed-out visitors
// there; the page shows them how to set up and asks them to sign in itself.
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'budget',
    component: () => import('../components/views/home/HomeView.vue'),
  },
  {
    // The key that Siri Shortcuts send with each bank SMS.
    path: '/ss-key',
    name: 'ss-key',
    component: () => import('../components/views/ss-key/SsApiKeyView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  ...sharedRoutes,
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior,
})

export default router
