/** The message choices on a guest's phone: the owner's, or the standard six. */
import { WISH_ICONS, WISH_TEMPLATES, WISHES, type WishTemplate } from '@/constants/Guestbook'
import type { GuestbookWish } from '@/interfaces/Guestbook.model'
import type { IconName } from './icons'

export type WishLocale = 'en' | 'zh'
/** A ready-made choice's words in one language. */
export type ReadyWords = (id: WishTemplate, locale: WishLocale) => string

export interface WishCard {
  /** Its own among the cards, and the same after an edit that leaves it as it was. */
  id: string
  icon: IconName
  /** In the reader's language, or else the other. */
  text: string
  /** Every wording of it, to tell whether it has been sent. */
  texts: string[]
}

export const isTemplate = (id: string): id is WishTemplate =>
  Object.prototype.hasOwnProperty.call(WISH_TEMPLATES, id)

const isWishIcon = (icon: string): icon is (typeof WISH_ICONS)[number] =>
  (WISH_ICONS as readonly string[]).includes(icon)

function card(wish: GuestbookWish, locale: WishLocale, ready: ReadyWords): WishCard | null {
  const other = locale === 'en' ? 'zh' : 'en'
  if ('id' in wish) {
    // a newer editor's choice that this phone has no words for is left out
    if (!isTemplate(wish.id)) return null
    const texts = [ready(wish.id, locale), ready(wish.id, other)]
    return { id: wish.id, icon: WISH_TEMPLATES[wish.id], text: texts[0]!, texts }
  }
  const texts = [wish[locale], wish[other]].filter((text): text is string => !!text)
  if (!texts.length) return null
  const icon = isWishIcon(wish.icon) ? wish.icon : 'wish'
  return { id: JSON.stringify([wish.icon, wish.en, wish.zh]), icon, text: texts[0]!, texts }
}

/** `wishes` as a guestbook has it: null (or absent, from an older server) is the standard six. */
export function wishCards(
  wishes: readonly GuestbookWish[] | null | undefined,
  locale: WishLocale,
  ready: ReadyWords,
): WishCard[] {
  const make = (list: readonly GuestbookWish[]) => {
    const cards = list.flatMap((wish) => card(wish, locale, ready) ?? [])
    return cards.filter((one, i) => cards.findIndex((other) => other.id === one.id) === i)
  }
  const chosen = make(wishes ?? [])
  return chosen.length ? chosen : make(WISHES.map((id) => ({ id })))
}
