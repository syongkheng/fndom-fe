import type { RouteRecordRaw } from 'vue-router'
import { useRouteGuards } from '@shared/hooks/useRouteGuards'

/** Pages every site has. */
export const sharedRoutes: RouteRecordRaw[] = [
  {
    path: '/profile',
    name: 'profile',
    component: () => import('@shared/components/views/authenticated/ProfileView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  {
    // Public privacy policy (linked from the footer).
    path: '/privacy',
    name: 'privacy',
    component: () => import('@shared/components/views/PrivacyPolicyView.vue'),
  },
  {
    path: '/404',
    name: '404',
    component: () => import('@shared/components/views/UnauthorizedView.vue'),
  },
]
