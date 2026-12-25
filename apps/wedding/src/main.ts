import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from '@shared/App.vue'
import router from './router'
import ElementPlus from 'element-plus'
import '@shared/assets/styles'

import { SITE } from '@shared/site'
import { i18n } from './i18n'
import { weddingSite } from './site'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(i18n)

app.use(ElementPlus)

app.provide(SITE, weddingSite)
app.mount('#app')
