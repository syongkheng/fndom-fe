import { createI18n } from 'vue-i18n'
import en from './locales/en'
import zh from './locales/zh'

const saved = localStorage.getItem('fndom-locale')
// a wedding guest comes in by a QR code: greet them in their phone's own language
const isGuest = /^\/(g\/|guestbook\/privacy)/.test(window.location.pathname)
const own = isGuest && navigator.language.toLowerCase().startsWith('zh') ? 'zh' : 'en'

export const i18n = createI18n({
  legacy: false,
  locale: saved ?? own,
  fallbackLocale: 'en',
  messages: { en, zh },
})
