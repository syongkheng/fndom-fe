import { describe, expect, it } from 'vitest'
import { WISHES, type WishTemplate } from '@/constants/Guestbook'
import { wishCards, type WishLocale } from '../wishes'

const ready = (id: WishTemplate, locale: WishLocale) => `${id}-${locale}`
const texts = (cards: ReturnType<typeof wishCards>) => cards.map((card) => card.text)

describe('the message choices on a phone', () => {
  it('are the standard six until the owner chooses, or for a server that knows none', () => {
    for (const none of [null, undefined, []]) {
      expect(texts(wishCards(none, 'en', ready))).toEqual(WISHES.map((id) => `${id}-en`))
    }
  })

  it('are the owner’s, in their order, each with its icon', () => {
    const cards = wishCards([{ id: 'thanks' }, { icon: 'love', en: 'Yay', zh: '好' }], 'zh', ready)
    expect(cards.map(({ icon, text }) => [icon, text])).toEqual([
      ['hi', 'thanks-zh'],
      ['love', '好'],
    ])
    // sent in either language, it has been sent
    expect(cards.map((card) => card.texts)).toEqual([
      ['thanks-zh', 'thanks-en'],
      ['好', 'Yay'],
    ])
  })

  it('show the other language of one written in one only', () => {
    const wishes = [
      { icon: 'love', en: 'Yay' },
      { icon: 'cheers', zh: '干杯' },
    ]
    expect(texts(wishCards(wishes, 'en', ready))).toEqual(['Yay', '干杯'])
    expect(texts(wishCards(wishes, 'zh', ready))).toEqual(['Yay', '干杯'])
  })

  it('leave out what this phone has no words for, and draw an unknown icon as words', () => {
    const wishes = [
      { id: 'from-the-future' },
      { icon: 'love' },
      { icon: 'dragon', en: 'Rawr' },
    ]
    expect(wishCards(wishes, 'en', ready)).toMatchObject([{ icon: 'wish', text: 'Rawr' }])
    // nothing left to show is as good as nothing chosen
    expect(wishCards([{ id: 'from-the-future' }], 'en', ready)).toHaveLength(WISHES.length)
  })

  it('are told apart even with one icon, and keep their id through an edit', () => {
    const [one, two] = wishCards(
      [
        { icon: 'love', en: 'One' },
        { icon: 'love', en: 'Two' },
      ],
      'en',
      ready,
    )
    expect(one!.id).not.toBe(two!.id)
    expect(wishCards([{ icon: 'love', en: 'Two' }], 'en', ready)[0]!.id).toBe(two!.id)
    // the same words twice are one card
    expect(
      wishCards([{ id: 'ever' }, { id: 'ever' }, { icon: 'love', en: 'A' }], 'en', ready),
    ).toHaveLength(2)
  })
})
