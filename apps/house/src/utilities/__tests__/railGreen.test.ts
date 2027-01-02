import { describe, expect, it } from 'vitest'
import { railGreen } from '@/constants/railgreen/data'
import type { FlatType } from '@/interfaces/RailGreen.model'
import {
  countByType,
  FLAT_TYPES,
  findStack,
  fiveRoomBlocks,
  flatsInStack,
  totalFlats,
} from '@/utilities/railGreen'

// HDB's unit distribution table (sales brochure, October 2023), per block:
// 2-room type 1, 2-room type 2, 3-room, 4-room, 5-room, 3Gen, total
const HDB_TABLE: Record<string, number[]> = {
  '30A': [38, 38, 38, 38, 0, 0, 152],
  '30B': [0, 93, 0, 38, 0, 0, 131],
  '30C': [38, 38, 38, 38, 0, 0, 152],
  '31A': [0, 0, 0, 64, 64, 0, 128],
  '32A': [0, 0, 0, 42, 54, 14, 110],
  '32B': [0, 0, 0, 52, 52, 0, 104],
  '32C': [0, 0, 0, 36, 48, 12, 96],
  '28A': [0, 0, 0, 178, 60, 0, 238],
  '28B': [0, 0, 0, 60, 180, 0, 240],
  '28C': [0, 0, 0, 180, 60, 0, 240],
  '29A': [0, 76, 38, 38, 0, 0, 152],
  '29B': [38, 38, 38, 38, 0, 0, 152],
}

describe('Rail Green I & II data', () => {
  it('has HDB’s 12 blocks, and no others', () => {
    expect(railGreen.blocks.map((b) => b.id).sort()).toEqual(Object.keys(HDB_TABLE).sort())
  })

  it('has, for every block, the number of flats of each type that HDB lists', () => {
    for (const block of railGreen.blocks) {
      const counts = countByType([block])
      const row = [...FLAT_TYPES.map((type) => counts[type]), totalFlats([block])]
      expect(row, block.id).toEqual(HDB_TABLE[block.id])
    }
  })

  it('adds up to HDB’s 1,895 flats', () => {
    const expected: Record<FlatType, number> = {
      '2r1': 114,
      '2r2': 283,
      '3r': 152,
      '4r': 802,
      '5r': 518,
      '3gen': 26,
    }
    expect(countByType()).toEqual(expected)
    expect(totalFlats()).toBe(1895)
  })

  it('keeps every stack inside its block, facing a real bearing', () => {
    for (const block of railGreen.blocks) {
      expect(new Set(block.stacks.map((s) => s.unit)).size).toBe(block.stacks.length)
      for (const s of block.stacks) {
        expect(s.floorFrom).toBeGreaterThanOrEqual(2)
        expect(s.floorTo).toBeLessThanOrEqual(block.storeys)
        expect(flatsInStack(s)).toBeGreaterThan(0)
        expect(s.facing).toBeGreaterThanOrEqual(0)
        expect(s.facing).toBeLessThan(360)
        // only 5-room flats have the planner's plan, so only they say which way round it is
        expect(typeof s.mirrored).toBe(s.type === '5r' ? 'boolean' : 'undefined')
      }
    }
  })

  it('has a side window in the main bedroom of Rail Green I’s 5-room flats only', () => {
    const stacks = railGreen.blocks.flatMap((b) => b.stacks.map((s) => ({ ...s, phase: b.phase })))
    for (const s of stacks) {
      expect(s.sideWindow).toBe(s.type === '5r' ? s.phase === 1 : undefined)
    }
    expect(stacks.filter((s) => s.sideWindow === true)).toHaveLength(16)
    expect(stacks.filter((s) => s.sideWindow === false)).toHaveLength(10)
  })

  it('offers only 5-room units to furnish', () => {
    const blocks = fiveRoomBlocks()
    expect(blocks.map((b) => b.id)).not.toContain('30A')
    for (const b of blocks) {
      for (const s of b.units) expect(findStack(b.id, s.unit)?.type).toBe('5r')
    }
    const flats = blocks.flatMap((b) => b.units).reduce((n, s) => n + flatsInStack(s), 0)
    expect(flats).toBe(518)
  })
})
