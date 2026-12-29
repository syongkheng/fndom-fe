/** A day runs from 4 in the morning to 4 the next, so that a party past midnight is still one. */
const DAY_STARTS_MS = 4 * 3_600_000

/** The day `time` belongs to, in this screen's own time zone. */
export function dayOf(time: number): string {
  const day = new Date(time - DAY_STARTS_MS)
  const two = (n: number) => String(n).padStart(2, '0')
  return `${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}`
}
