import { appConfig } from '../../packages/shared/vite.base'

export default appConfig(import.meta.url, {
  'vendor-vue': ['vue', 'vue-router', 'pinia'],
  'vendor-element': ['element-plus'],
  'vendor-chart': ['chart.js', 'vue-chartjs'],
})
