import { useRouteGuards } from '@/hooks/useRouteGuards'
import { IS_WEDDING } from '@/constants/Site'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

const guestbookList = () => import('../components/views/guestbook/GuestbookListView.vue')

// Pages both sites have.
const sharedRoutes: RouteRecordRaw[] = [
  {
    path: '/profile',
    name: 'profile',
    component: () => import('../components/views/authenticated/ProfileView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  {
    // Wedding guestbook, guest's phone: public, reached by the table QR. bare: no app chrome or sign-in check.
    path: '/g/:token',
    name: 'guestbook-guest',
    component: () => import('../components/views/guestbook/GuestView.vue'),
    meta: { bare: true },
  },
  {
    // LED screen: the wall key is in the #fragment, which is never sent to a server.
    path: '/guestbook/wall',
    name: 'guestbook-wall',
    component: () => import('../components/views/guestbook/WallView.vue'),
    meta: { bare: true },
  },
  {
    path: '/guestbook/:id(\\d+)',
    name: 'guestbook-manage',
    component: () => import('../components/views/guestbook/GuestbookManageView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  {
    // The same policy, opened from a guest's phone: no sign-in check or analytics on the venue's Wi-Fi.
    path: '/guestbook/privacy',
    name: 'guestbook-privacy',
    component: () => import('../components/views/PrivacyPolicyView.vue'),
    meta: { bare: true },
  },
  {
    // Public privacy policy (linked from the footer).
    path: '/privacy',
    name: 'privacy',
    component: () => import('../components/views/PrivacyPolicyView.vue'),
  },
  {
    path: '/404',
    name: '404',
    component: () => import('../components/views/UnauthorizedView.vue'),
  },
]

// awense.com (and localhost, previews). The guestbook pages stay here for local testing;
// vercel.json sends the live addresses on to wedding.awense.com.
const mainRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'home',
    // Workbench home for everyone: signed-out visitors see the same layout and each
    // panel shows its own sign-in state, so there is no auth guard here.
    component: () => import('../components/views/dashboard/DashboardView.vue'),
  },
  {
    // Local-only planner (layout lives in localStorage), so no auth guard.
    // fullbleed: fills the viewport under the header; hideFooter: canvas owns the scroll gestures.
    path: '/house',
    name: 'house',
    component: () => import('../components/views/house/HousePlannerView.vue'),
    meta: { fullbleed: true, hideFooter: true },
  },
  {
    // Public read-only 3D view of a house someone shared (a snapshot made from the planner's Share dialog).
    path: '/house/view/:token',
    name: 'house-view',
    component: () => import('../components/views/house/HouseSharedView.vue'),
    meta: { fullbleed: true, hideFooter: true },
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
    path: '/ss-key',
    name: 'ss-key',
    component: () => import('../components/views/ss-key/SsApiKeyView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  {
    path: '/apple-pay',
    name: 'apple-pay',
    component: () => import('../components/views/applepay/ApplePayDashboardView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  {
    path: '/admin',
    name: 'admin',
    component: () => import('../components/views/admin/AdminView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().systemR5Guard({ next }),
  },
  {
    path: '/admin/users',
    name: 'admin-users',
    component: () => import('../components/views/admin/UserManagementView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().systemR5Guard({ next }),
  },
  {
    path: '/admin/tg-image',
    name: 'admin-tg-image',
    component: () => import('../components/views/admin/TgImageAdminView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().systemR5Guard({ next }),
  },
  {
    // Analytics dashboards: any signed-in user; the list/summary endpoints only return
    // systems the user owns (SYSTEM_R5) or has been granted.
    path: '/analytics',
    name: 'analytics',
    component: () => import('../components/views/analytics/AnalyticsHomeView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  {
    path: '/analytics/:systemKey',
    name: 'analytics-dashboard',
    component: () => import('../components/views/analytics/AnalyticsDashboardView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  {
    path: '/admin/analytics-access',
    name: 'admin-analytics-access',
    component: () => import('../components/views/admin/AnalyticsAccessView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().systemR5Guard({ next }),
  },
  {
    path: '/admin/telegram-log-subscriptions',
    name: 'admin-telegram-log-subscriptions',
    component: () => import('../components/views/admin/TelegramLogSubscriptionView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().systemR5Guard({ next }),
  },
  {
    path: '/bus',
    name: 'bus',
    component: () => import('../components/views/bus/HomeView.vue'),
  },
  {
    // The signed-in user's own guestbooks: create, list and manage.
    path: '/guestbook',
    name: 'guestbook-list',
    component: guestbookList,
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  ...sharedRoutes,
]

// wedding.awense.com: only the guestbook. '/' must stay public, because the guards send signed-out
// visitors there; the page asks them to sign in itself.
const weddingRoutes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'guestbook-list',
    component: guestbookList,
  },
  {
    path: '/guestbook',
    redirect: '/',
  },
  ...sharedRoutes,
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

export const routesFor = (wedding: boolean) => (wedding ? weddingRoutes : mainRoutes)

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: routesFor(IS_WEDDING),
})

export default router
