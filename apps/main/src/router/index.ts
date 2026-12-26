import { useRouteGuards } from '@shared/hooks/useRouteGuards'
import { scrollBehavior } from '@shared/router/scrollBehavior'
import { sharedRoutes } from '@shared/router/sharedRoutes'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

// awense.com. The house planner, guestbook and expense tracking are sites of their own (apps/house,
// apps/wedding, apps/budget), and so are the owner's tools (apps/admin); vercel.json sends their old addresses there.
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    // The front page: a card for each site. Public, because the guards send signed-out visitors
    // here with ?showLogin=true.
    component: () => import('../components/views/home/HomeView.vue'),
  },
  {
    path: '/camera',
    name: 'camera',
    component: () => import('../components/views/camera/CameraDashboardView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  {
    path: '/workbench',
    name: 'workbench',
    component: () => import('../components/views/WorkbenchView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().systemR5Guard({ next }),
  },
  {
    // Legacy URL — the workbench now lives at '/'.
    path: '/dashboard',
    name: 'dashboard',
    redirect: '/',
  },
  {
    path: '/flat',
    name: 'flat',
    component: () => import('../components/views/flat/HomeView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().systemR5Guard({ next }),
  },
  {
    path: '/bus',
    name: 'bus',
    component: () => import('../components/views/bus/HomeView.vue'),
  },
  ...sharedRoutes,
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
  scrollBehavior,
})

export default router
