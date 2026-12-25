import { appConfig } from '../../packages/shared/vite.base'

export default appConfig(import.meta.url, {
  'vendor-vue': ['vue', 'vue-router', 'pinia'],
  'vendor-element': ['element-plus'],
  // only the planner and the shared view draw in 3D; both are lazy routes
  'vendor-three': ['three'],
})
