export type FlatType = '2r1' | '2r2' | '3r' | '4r' | '5r' | '3gen'

/** 1 = Rail Green I, 2 = Rail Green II. */
export type Phase = 1 | 2

export type SitePoint = [number, number]

/** One column of flats above each other: the same unit number on every floor it runs through. */
export interface UnitStack {
  unit: string
  type: FlatType
  floorFrom: number
  floorTo: number
  /** position on the site, metres: x east, y south */
  x: number
  y: number
  /** compass bearing of the window side, degrees clockwise from north */
  facing: number
  /** 5-room only: a mirror image of the planner's floor plan */
  mirrored?: boolean
  /** 5-room only: the main bedroom also has a window in its side wall */
  sideWindow?: boolean
}

export interface Block {
  id: string
  phase: Phase
  storeys: number
  stacks: UnitStack[]
}

export interface SiteContext {
  canal: SitePoint[]
  road: SitePoint[]
  roadWidth: number
  carParks: SitePoint[][]
}

export interface RailGreenData {
  /** HDB's sales brochure, where the facts were read */
  source: string
  brochureDate: string
  context: SiteContext
  footprint: Record<FlatType, [number, number]>
  blocks: Block[]
}
