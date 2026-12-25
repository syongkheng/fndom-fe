import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from '@shared/App.vue'
import router from './router'
import ElementPlus from 'element-plus'
import '@shared/assets/styles'
import './assets/planner.css'

import { SITE } from '@shared/site'
import { i18n } from './i18n'
import { houseSite } from './site'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.use(i18n)

app.use(ElementPlus)

app.provide(SITE, houseSite)
app.mount('#app')
