import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import ElementPlus from 'element-plus'
// Fonts are self-hosted (bundled from @fontsource) instead of Google Fonts, so visitors' browsers
// never call a third-party font server (see the privacy page). Noto Sans SC is split by unicode-range,
// so a browser only downloads the slices for the characters on screen.
import '@fontsource/nunito/400.css'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/700.css'
import '@fontsource/nunito/800.css'
import '@fontsource/noto-sans-sc/400.css'
import '@fontsource/noto-sans-sc/500.css'
import '@fontsource/noto-sans-sc/700.css'
import 'element-plus/dist/index.css'
import 'element-plus/theme-chalk/dark/css-vars.css'
import './assets/main.css'
import './assets/typography.css'
import 'leaflet/dist/leaflet.css'

import { i18n } from './i18n'
import { IS_WEDDING } from './constants/Site'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(i18n)

app.use(ElementPlus)

// index.html is shared with awense.com
if (IS_WEDDING) {
  document.title = i18n.global.t('wedding.name')
  document.documentElement.classList.add('site-wedding')
}
app.mount('#app')
