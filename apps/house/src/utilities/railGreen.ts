import { railGreen } from '@/constants/railgreen/data'
import type { Block, FlatType, UnitStack } from '@/interfaces/RailGreen.model'

export const FLAT_TYPES: FlatType[] = ['2r1', '2r2', '3r', '4r', '5r', '3gen']

/** One flat per floor from `floorFrom` up to `floorTo`. */
export const flatsInStack = (s: UnitStack) => s.floorTo - s.floorFrom + 1

export function countByType(blocks: Block[] = railGreen.blocks): Record<FlatType, number> {
  const out: Record<FlatType, number> = { '2r1': 0, '2r2': 0, '3r': 0, '4r': 0, '5r': 0, '3gen': 0 }
  for (const block of blocks) for (const s of block.stacks) out[s.type] += flatsInStack(s)
  return out
}

export const totalFlats = (blocks: Block[] = railGreen.blocks) =>
  Object.values(countByType(blocks)).reduce((sum, n) => sum + n, 0)

export const findBlock = (id: string): Block | undefined => railGreen.blocks.find((b) => b.id === id)

export const findStack = (blockId: string, unit: string): UnitStack | undefined =>
  findBlock(blockId)?.stacks.find((s) => s.unit === unit)

/** The 5-room stacks the planner's floor plan fits, by block; blocks without any are left out. */
export const fiveRoomBlocks = (): { id: string; units: UnitStack[] }[] =>
  railGreen.blocks
    .map((b) => ({ id: b.id, units: b.stacks.filter((s) => s.type === '5r') }))
    .filter((b) => b.units.length)
