import { describe, expect, it } from 'vitest'
import { DIRECTIONS } from '@/utilities/compass'
import {
  groupOf,
  isGood,
  kuaOfDirection,
  personalKua,
  sittingOf,
  starsOf,
  type Kua,
} from '@/utilities/fengshui/eightMansions'

const ALL: Kua[] = [1, 2, 3, 4, 6, 7, 8, 9]
const directionOfKua = (kua: Kua) => DIRECTIONS.find((d) => kuaOfDirection(d) === kua)!

describe('Eight Mansions table', () => {
  it('reads as the verse for a home sitting north (Kan)', () => {
    expect(starsOf(1)).toEqual({
      n: 'fuWei',
      ne: 'wuGui',
      e: 'tianYi',
      se: 'shengQi',
      s: 'yanNian',
      sw: 'jueMing',
      w: 'huoHai',
      nw: 'liuSha',
    })
  })

  it('and for a few others', () => {
    expect(starsOf(6).w).toBe('shengQi')
    expect(starsOf(6).s).toBe('jueMing')
    expect(starsOf(9).e).toBe('shengQi')
    expect(starsOf(2).n).toBe('jueMing')
    expect(starsOf(8).sw).toBe('shengQi')
  })

  it('gives every trigram each of the eight stars once', () => {
    for (const kua of ALL) expect(new Set(Object.values(starsOf(kua))).size).toBe(8)
  })

  it('favours the directions of the same group, East or West', () => {
    for (const kua of ALL) {
      for (const d of DIRECTIONS) {
        expect(isGood(starsOf(kua)[d]), `${kua} ${d}`).toBe(
          groupOf(kua) === groupOf(kuaOfDirection(d)),
        )
      }
    }
  })

  it('is mutual: what one trigram is to another, the other is to it', () => {
    for (const a of ALL) {
      for (const b of ALL) expect(starsOf(a)[directionOfKua(b)]).toBe(starsOf(b)[directionOfKua(a)])
    }
  })
})

describe('the side a home sits on', () => {
  it('is the opposite of the side it faces', () => {
    expect(sittingOf(180)).toMatchObject({ direction: 'n', kua: 1, borderline: null })
    expect(sittingOf(0)).toMatchObject({ direction: 's', kua: 9, borderline: null })
    expect(sittingOf(270)).toMatchObject({ direction: 'e', kua: 3 })
  })

  it('says when it is close to the next direction', () => {
    // sits at 152°: south-east, 5.5° short of south
    expect(sittingOf(332)).toMatchObject({ direction: 'se', borderline: 's' })
    // sits at 118°: south-east, just past east
    expect(sittingOf(298)).toMatchObject({ direction: 'se', borderline: 'e' })
    // sits at 5°: north, well inside
    expect(sittingOf(185).borderline).toBeNull()
    // sits at 345°: north, close to north-west
    expect(sittingOf(165)).toMatchObject({ direction: 'n', borderline: 'nw' })
  })
})

describe('a person’s number', () => {
  it.each([
    [1980, 2, 4],
    [1981, 1, 8], // women take 8 for 5
    [1986, 2, 1], // and men 2
    [1989, 2, 4],
    [1990, 1, 8],
    [1999, 1, 8],
    [2000, 9, 6],
    [2004, 2, 1],
    [2008, 1, 8],
    [2009, 9, 6],
  ])('born %i: %i for a man, %i for a woman', (year, male, female) => {
    expect(personalKua(year, false, 'male')).toBe(male)
    expect(personalKua(year, false, 'female')).toBe(female)
  })

  it('counts a birth before Li Chun as the year before', () => {
    expect(personalKua(1990, true, 'male')).toBe(personalKua(1989, false, 'male'))
    // and that crosses the change of rule at 2000
    expect(personalKua(2000, true, 'female')).toBe(personalKua(1999, false, 'female'))
  })

  it('is never 5', () => {
    for (let year = 1901; year <= 2030; year++) {
      for (const gender of ['male', 'female'] as const) {
        const kua = personalKua(year, false, gender)
        expect(ALL).toContain(kua)
      }
    }
  })
})
