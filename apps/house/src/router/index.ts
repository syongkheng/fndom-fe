import { sharedRoutes } from '@shared/router/sharedRoutes'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'

// house.awense.com: the floor planner. '/' must stay public, because the guards send signed-out visitors
// there with ?showLogin=true, so sign-in opens over the planner.
export const routes: RouteRecordRaw[] = [
  {
    // Public: without an account the layout lives in this browser (localStorage). A first visit is told
    // what the planner is before it gets it.
    // fullbleed: fills the viewport under the header; hideFooter: the canvas owns the scroll gestures.
    path: '/',
    name: 'house',
    component: () => import('../components/views/house/HouseHomeView.vue'),
    meta: { fullbleed: true, hideFooter: true },
  },
  {
    // What the planner is, whether or not this browser has used it.
    path: '/about',
    name: 'about',
    component: () => import('../components/views/house/HouseHomeView.vue'),
    meta: { fullbleed: true, hideFooter: true },
  },
  {
    // Public read-only 3D view of a house someone shared (a snapshot made from the planner's Share dialog).
    // Links already handed out have this path: keep it.
    path: '/house/view/:token',
    name: 'house-view',
    component: () => import('../components/views/house/HouseSharedView.vue'),
    meta: { fullbleed: true, hideFooter: true },
  },
  {
    // Public: Rail Green I & II in 3D. A normal page, which scrolls and has the footer.
    path: '/rail-green',
    name: 'rail-green',
    component: () => import('../components/views/railgreen/RailGreenView.vue'),
  },
  ...sharedRoutes,
  {
    // includes /house, where the planner was on awense.com
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
})

export default router
