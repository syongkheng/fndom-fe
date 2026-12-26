import { useRouteGuards } from '@shared/hooks/useRouteGuards'
import { sharedRoutes } from '@shared/router/sharedRoutes'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import type { Component } from 'vue'

/** A page only the owner may open: the guard runs before the page, so nobody else calls its API. */
const ownerPage = (
  path: string,
  name: string,
  component: () => Promise<Component>,
): RouteRecordRaw => ({
  path,
  name,
  component,
  meta: { ownerOnly: true },
  beforeEnter: async (to, from, next) => useRouteGuards().systemR5Guard({ next }),
})

// admin.awense.com. '/' must stay public, because the guards send signed-out visitors there.
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'admin',
    component: () => import('../components/views/home/HomeView.vue'),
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
})

export default router
