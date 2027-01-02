import { DIRECTIONS, directionOf, normalizeBearing, type Direction } from '@/utilities/compass'

/**
 * Eight Mansions (Ba Zhai, 八宅). Each of the eight directions has a trigram, numbered like the Lo Shu
 * (there is no 5). A home belongs to the trigram of the side it "sits" on, the opposite of the side it
 * faces; a person has a number from their birth year. Both use the same table of directions.
 */
export type Kua = 1 | 2 | 3 | 4 | 6 | 7 | 8 | 9

export const GOOD_STARS = ['shengQi', 'tianYi', 'yanNian', 'fuWei'] as const
export const BAD_STARS = ['huoHai', 'wuGui', 'liuSha', 'jueMing'] as const
export type Star = (typeof GOOD_STARS)[number] | (typeof BAD_STARS)[number]

export const isGood = (star: Star) => (GOOD_STARS as readonly Star[]).includes(star)

const KUA_OF: Record<Direction, Kua> = { n: 1, ne: 8, e: 3, se: 4, s: 9, sw: 2, w: 7, nw: 6 }
export const kuaOfDirection = (direction: Direction): Kua => KUA_OF[direction]

/** East (1, 3, 4, 9) or West (2, 6, 7, 8) group. */
export const groupOf = (kua: Kua): 'east' | 'west' => ([1, 3, 4, 9].includes(kua) ? 'east' : 'west')

/**
 * The traditional verse (大游年歌), as directions per star, in the order
 * Sheng Qi, Tian Yi, Yan Nian, Fu Wei, then Huo Hai, Wu Gui, Liu Sha, Jue Ming.
 */
const TABLE: Record<Kua, Direction[]> = {
  1: ['se', 'e', 's', 'n', 'w', 'ne', 'nw', 'sw'],
  2: ['ne', 'w', 'nw', 'sw', 'e', 'se', 's', 'n'],
  3: ['s', 'n', 'se', 'e', 'sw', 'nw', 'ne', 'w'],
  4: ['n', 's', 'e', 'se', 'nw', 'sw', 'w', 'ne'],
  6: ['w', 'ne', 'sw', 'nw', 'se', 'e', 'n', 's'],
  7: ['nw', 'sw', 'ne', 'w', 'n', 's', 'se', 'e'],
  8: ['sw', 'nw', 'w', 'ne', 's', 'n', 'e', 'se'],
  9: ['e', 'se', 'n', 's', 'ne', 'w', 'sw', 'nw'],
}
const STARS: Star[] = [...GOOD_STARS, ...BAD_STARS]

/** What each direction is for a trigram or a person's number. */
export function starsOf(kua: Kua): Record<Direction, Star> {
  const directions = TABLE[kua]
  return Object.fromEntries(
    DIRECTIONS.map((d) => [d, STARS[directions.indexOf(d)]]),
  ) as Record<Direction, Star>
}

/** Bearings closer than this to the edge between two directions are called borderline. */
export const BORDERLINE_DEGREES = 8

export interface Sitting {
  bearing: number
  direction: Direction
  kua: Kua
  /** set when a small error in the bearing would change the answer: the direction on the other side of the edge */
  borderline: Direction | null
}

/** Which direction (and so which kind of home) a flat facing `facing` degrees sits on. */
export function sittingOf(facing: number): Sitting {
  const bearing = normalizeBearing(facing + 180)
  const direction = directionOf(bearing)
  // how far clockwise of the direction's centre, -22.5..22.5
  const off = normalizeBearing(bearing - DIRECTIONS.indexOf(direction) * 45 + 180) - 180
  const borderline =
    22.5 - Math.abs(off) <= BORDERLINE_DEGREES
      ? directionOf(bearing + (off < 0 ? -BORDERLINE_DEGREES : BORDERLINE_DEGREES) * 2)
      : null
  return { bearing, direction, kua: kuaOfDirection(direction), borderline }
}

export type Gender = 'male' | 'female'

const digitRoot = (n: number) => (n === 0 ? 0 : 1 + ((n - 1) % 9))

/**
 * A person's number from the year they were born and their gender. The year starts at Li Chun
 * (about 4 February), so someone born before it counts the year before. The rule changes at 2000.
 */
export function personalKua(year: number, beforeLichun: boolean, gender: Gender): Kua {
  const solarYear = beforeLichun ? year - 1 : year
  const d = digitRoot(solarYear % 100)
  const from2000 = solarYear >= 2000
  const n =
    gender === 'male' ? digitRoot((from2000 ? 9 : 10) - d) || 9 : digitRoot(d + (from2000 ? 6 : 5))
  // there is no 5: men take 2, women 8
  return (n === 5 ? (gender === 'male' ? 2 : 8) : n) as Kua
}
