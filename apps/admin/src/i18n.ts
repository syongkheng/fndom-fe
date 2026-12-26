import { i18n } from '@shared/i18n'
import en from './locales/en'
import zh from './locales/zh'

i18n.global.mergeLocaleMessage('en', en)
i18n.global.mergeLocaleMessage('zh', zh)

export { i18n }
