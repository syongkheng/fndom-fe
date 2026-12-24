import { AVATAR_PARTS, CLOTHES_PALETTE, HAIR_PALETTE, SKIN_PALETTE } from '@/constants/Guestbook'
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'

export function randomAvatar(random: () => number = Math.random): GuestbookAvatar {
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]
  return {
    hair: pick(AVATAR_PARTS.hair),
    top: pick(AVATAR_PARTS.top),
    bottom: pick(AVATAR_PARTS.bottom),
    accessory: pick(AVATAR_PARTS.accessory),
    skinColor: pick(SKIN_PALETTE),
    hairColor: pick(HAIR_PALETTE),
    topColor: pick(CLOTHES_PALETTE),
    bottomColor: pick(CLOTHES_PALETTE),
  }
}
