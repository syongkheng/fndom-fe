import { createI18n } from 'vue-i18n'
import en from './locales/en'
import zh from './locales/zh'

// The one i18n instance, holding the copy both sites use. Each app adds its own in its src/i18n.ts,
// and app code imports it from there ('@/i18n').
export const i18n = createI18n({
  legacy: false,
  locale: localStorage.getItem('fndom-locale') ?? 'en',
  fallbackLocale: 'en',
  messages: { en, zh },
})
