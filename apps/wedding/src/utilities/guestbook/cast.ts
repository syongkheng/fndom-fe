/**
 * Ready-made characters, so that nobody has to dress one up to join: people of every age in outfits
 * that go together. All of it is in the parts and colours a guest can also pick themselves.
 */
import { CLOTHES_PALETTE, HAIR_PALETTE, SKIN_PALETTE } from '@/constants/Guestbook'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'

const [BLACK, DARK, CHESTNUT, FAIR, BLONDE, GREY, AUBURN, , WHITE] = HAIR_PALETTE
const [IVORY, CHARCOAL, SLATE, RED, PINK, ORANGE, YELLOW, GREEN, TEAL, BLUE, PURPLE, BROWN] =
  CLOTHES_PALETTE

type Outfit = Pick<GuestbookAvatar, 'top' | 'topColor' | 'bottom' | 'bottomColor'>

const outfit = (
  top: Outfit['top'],
  topColor: string,
  bottom: Outfit['bottom'],
  bottomColor: string,
): Outfit => ({ top, topColor, bottom, bottomColor })
const dress = (colour: string) => outfit('dress', colour, 'skirt', colour)
const suit = (colour: string) => outfit('suit', colour, 'trousers', colour)

interface Character {
  hair: GuestbookAvatar['hair'][]
  hairColor: string[]
  accessory: GuestbookAvatar['accessory'][]
  outfit: Outfit[]
}

const CAST = {
  grandmother: {
    hair: ['bun', 'curly', 'bob'],
    hairColor: [GREY, WHITE],
    accessory: ['glasses', 'glasses', 'none', 'flower'],
    outfit: [
      dress(PURPLE),
      dress(TEAL),
      dress(RED),
      outfit('shirt', PINK, 'skirt', SLATE),
      outfit('shirt', IVORY, 'skirt', PURPLE),
    ],
  },
  grandfather: {
    hair: ['short', 'bald'],
    hairColor: [GREY, WHITE],
    accessory: ['glasses', 'glasses', 'none', 'bowtie'],
    outfit: [
      suit(BROWN),
      suit(SLATE),
      outfit('shirt', TEAL, 'trousers', CHARCOAL),
      outfit('shirt', IVORY, 'trousers', BROWN),
      outfit('shirt', GREEN, 'trousers', BROWN),
    ],
  },
  woman: {
    hair: ['long', 'bob', 'bun', 'curly'],
    hairColor: [BLACK, BLACK, DARK, CHESTNUT, AUBURN],
    accessory: ['none', 'none', 'flower', 'glasses'],
    outfit: [dress(PINK), dress(TEAL), dress(RED), dress(GREEN), dress(BLUE), dress(YELLOW)],
  },
  man: {
    hair: ['short', 'short', 'spiky', 'curly'],
    hairColor: [BLACK, BLACK, DARK, CHESTNUT],
    accessory: ['none', 'none', 'glasses', 'bowtie'],
    outfit: [
      suit(BLUE),
      suit(CHARCOAL),
      suit(TEAL),
      outfit('shirt', IVORY, 'trousers', BLUE),
      outfit('shirt', PINK, 'trousers', CHARCOAL),
    ],
  },
  girl: {
    hair: ['ponytail', 'ponytail', 'long', 'bob'],
    hairColor: [BLACK, DARK, FAIR, BLONDE],
    accessory: ['none', 'flower'],
    outfit: [
      dress(YELLOW),
      dress(PINK),
      dress(ORANGE),
      outfit('tshirt', RED, 'skirt', BLUE),
      outfit('hoodie', PURPLE, 'shorts', PINK),
    ],
  },
  boy: {
    hair: ['spiky', 'short', 'curly'],
    hairColor: [BLACK, DARK, CHESTNUT],
    accessory: ['none', 'none', 'cap', 'glasses'],
    outfit: [
      outfit('tshirt', YELLOW, 'shorts', BLUE),
      outfit('hoodie', GREEN, 'shorts', BROWN),
      outfit('hoodie', RED, 'shorts', CHARCOAL),
      outfit('tshirt', TEAL, 'shorts', ORANGE),
      outfit('hoodie', BLUE, 'shorts', SLATE),
    ],
  },
} satisfies Record<string, Character>

export type Who = keyof typeof CAST
export const EVERYONE = Object.keys(CAST) as Who[]

export function character(
  who: Who,
  random: () => number = Math.random,
  skinColor?: string,
): GuestbookAvatar {
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]
  const { hair, hairColor, accessory, outfit: outfits }: Character = CAST[who]
  return {
    hair: pick(hair),
    hairColor: pick(hairColor),
    accessory: pick(accessory),
    skinColor: skinColor ?? pick(SKIN_PALETTE),
    ...pick(outfits),
  }
}

/** One of everyone, no two in the same skin tone. */
export function characters(random: () => number = Math.random): GuestbookAvatar[] {
  const skins = [...SKIN_PALETTE]
  return EVERYONE.map((who) => {
    const [skin] = skins.splice(Math.floor(random() * skins.length), 1)
    return character(who, random, skin)
  })
}
