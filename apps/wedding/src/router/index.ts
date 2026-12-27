import { useRouteGuards } from '@shared/hooks/useRouteGuards'
import { sharedRoutes } from '@shared/router/sharedRoutes'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

// wedding.awense.com: only the guestbook. '/' must stay public, because the guards send signed-out
// visitors there; the page asks them to sign in itself.
export const routes: RouteRecordRaw[] = [
  {
    path: '/',
    name: 'guestbook-list',
    component: () => import('@/components/views/guestbook/GuestbookListView.vue'),
  },
  {
    path: '/guestbook',
    redirect: '/',
  },
  {
    // Guest's phone: public, reached by the table QR. bare: no app chrome or sign-in check.
    path: '/g/:token',
    name: 'guestbook-guest',
    component: () => import('@/components/views/guestbook/GuestView.vue'),
    meta: { bare: true },
  },
  {
    // LED screen: the wall key is in the #fragment, which is never sent to a server.
    path: '/guestbook/wall',
    name: 'guestbook-wall',
    component: () => import('@/components/views/guestbook/WallView.vue'),
    meta: { bare: true },
  },
  {
    path: '/guestbook/:id(\\d+)',
    name: 'guestbook-manage',
    component: () => import('@/components/views/guestbook/GuestbookManageView.vue'),
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  {
    // The day played back to its owner: the screen as it was, so the whole of this one too.
    path: '/guestbook/:id(\\d+)/replay',
    name: 'guestbook-replay',
    component: () => import('@/components/views/guestbook/ReplayView.vue'),
    meta: { bare: true },
    beforeEnter: async (to, from, next) => useRouteGuards().authGuard({ next }),
  },
  {
    // The privacy policy, opened from a guest's phone: no sign-in check or analytics on the venue's Wi-Fi.
    path: '/guestbook/privacy',
    name: 'guestbook-privacy',
    component: () => import('@shared/components/views/PrivacyPolicyView.vue'),
    meta: { bare: true },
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
})

export default router
