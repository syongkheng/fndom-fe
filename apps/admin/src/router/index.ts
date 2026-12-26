import { useRouteGuards } from '@shared/hooks/useRouteGuards'
import { scrollBehavior } from '@shared/router/scrollBehavior'
import { sharedRoutes } from '@shared/router/sharedRoutes'
import {
  createRouter,
  createWebHistory,
  type NavigationGuardNext,
  type RouteRecordRaw,
} from 'vue-router'
import { useStepUpStore } from '@/stores/stepUp'
import { safeRedirect } from '@/utilities/redirect'
import type { Component } from 'vue'

/**
 * A page only the owner may open: the guard runs before the page, so nobody else calls its API, and
 * the owner calls it only once unlocked with an emailed code.
 */
const ownerPage = (
  path: string,
  name: string,
  component: () => Promise<Component>,
): RouteRecordRaw => ({
  path,
  name,
  component,
  meta: { ownerOnly: true },
  beforeEnter: async (to, from, next) =>
    useRouteGuards().systemR5Guard({
      next: ((where?: Parameters<NavigationGuardNext>[0]) => {
        if (where === undefined && !useStepUpStore().activeToken()) {
          next({ name: 'unlock', query: { redirect: to.fullPath } })
        } else next(where as never)
      }) as NavigationGuardNext,
    }),
})

// admin.awense.com. '/' must stay public, because the guards send signed-out visitors there.
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'admin',
    component: () => import('../components/views/home/HomeView.vue'),
  },
  {
    path: '/unlock',
    name: 'unlock',
    component: () => import('../components/views/unlock/UnlockView.vue'),
    meta: { ownerOnly: true },
    beforeEnter: async (to, from, next) =>
      useRouteGuards().systemR5Guard({
        next: ((where?: Parameters<NavigationGuardNext>[0]) => {
          if (where === undefined && useStepUpStore().activeToken()) {
            next(safeRedirect(to.query.redirect))
          } else next(where as never)
        }) as NavigationGuardNext,
      }),
  },
  ownerPage('/logs', 'logs', () => import('../components/views/logs/LogsView.vue')),
  ownerPage('/users', 'users', () => import('../components/views/users/UserManagementView.vue')),
  ownerPage('/domains', 'domains', () => import('../components/views/domains/DomainsView.vue')),
  ownerPage(
    '/analytics',
    'analytics',
    () => import('../components/views/analytics/AnalyticsHomeView.vue'),
  ),
  ownerPage(
    '/analytics/:systemKey',
    'analytics-dashboard',
    () => import('../components/views/analytics/AnalyticsDashboardView.vue'),
  ),
  ownerPage(
    '/analytics-access',
    'analytics-access',
    () => import('../components/views/tools/AnalyticsAccessView.vue'),
  ),
  ownerPage(
    '/tg-image',
    'tg-image',
    () => import('../components/views/tools/TgImageAdminView.vue'),
  ),
  ownerPage(
    '/telegram-log-subscriptions',
    'telegram-log-subscriptions',
    () => import('../components/views/tools/TelegramLogSubscriptionView.vue'),
  ),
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
