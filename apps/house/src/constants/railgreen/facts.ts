import type { FlatType, Phase } from '@/interfaces/RailGreen.model'

/**
 * HDB's own figures for Rail Green I & II at its October 2023 sales launch: prices and waiting times from
 * Annex A of the launch, floor areas from the annex and the sales brochure. Prices exclude grants and are
 * for 99-year leases; they are what was quoted then, not what a flat costs now.
 */
export const ANNEX_URL =
  'https://www.hdb.gov.sg/-/media/hdb-pulse/news/2023/hdb-launches-6800-flats-in-october-2023-bto-exercise/Annex-A---Oct-2023-BTO.pdf'

export const FLAT_FACTS: Record<
  FlatType,
  {
    /** approximate floor area in m², air-con ledge included: [smallest, largest] */
    area: [number, number]
    /** indicative price at launch, S$: [lowest, highest] */
    price: [number, number]
    /** its colour on the model and in the legend (Okabe-Ito, told apart with colour blindness) */
    colour: string
  }
> = {
  '2r1': { area: [38, 38], price: [106_000, 132_000], colour: '#f0e442' },
  '2r2': { area: [48, 48], price: [134_000, 168_000], colour: '#e69f00' },
  '3r': { area: [69, 69], price: [216_000, 272_000], colour: '#009e73' },
  '4r': { area: [93, 95], price: [319_000, 437_000], colour: '#56b4e9' },
  '5r': { area: [113, 115], price: [463_000, 595_000], colour: '#0072b2' },
  '3gen': { area: [120, 120], price: [471_000, 530_000], colour: '#cc79a7' },
}

/** Estimated months from flat selection to completion, as quoted at launch. */
export const WAITING_MONTHS: Record<Phase, number> = { 1: 39, 2: 48 }
