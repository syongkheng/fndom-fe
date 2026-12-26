import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from '@shared/App.vue'
import router from './router'
import { installStepUp } from './interceptors/stepUp'
import ElementPlus from 'element-plus'
import '@shared/assets/styles'

import { SITE } from '@shared/site'
import { disableAnalytics } from '@shared/analytics'
import { i18n } from './i18n'
import { adminSite } from './site'

// the owner looking at the figures must not be counted in them
disableAnalytics()

const app = createApp(App)

app.use(createPinia())
installStepUp(router)
app.use(router)
app.use(i18n)

app.use(ElementPlus)

app.provide(SITE, adminSite)
app.mount('#app')
