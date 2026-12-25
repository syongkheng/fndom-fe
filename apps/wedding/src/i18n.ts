import { i18n } from '@shared/i18n'
import en from './locales/en'
import zh from './locales/zh'

i18n.global.mergeLocaleMessage('en', en)
i18n.global.mergeLocaleMessage('zh', zh)

// a wedding guest comes in by a QR code: greet them in their phone's own language
const isGuest = /^\/(g\/|guestbook\/privacy)/.test(window.location.pathname)
if (
  isGuest &&
  !localStorage.getItem('fndom-locale') &&
  navigator.language.toLowerCase().startsWith('zh')
) {
  i18n.global.locale.value = 'zh'
}

export { i18n }
