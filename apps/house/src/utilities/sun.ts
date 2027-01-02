import type { Area, PlanWindow, Point } from '@/constants/houseplan/floorplan'
import { planDirection } from '@/utilities/compass'
import { areaPolygon, clipHalfPlane, clipPolygon, polygonArea } from '@/utilities/polygon'

/** Singapore (Choa Chu Kang); the clock is UTC+8 all year. */
export const LATITUDE = 1.35
const LONGITUDE = 103.82
const UTC_OFFSET = 8
/** Each month is drawn around its 21st, so March, June, September and December show the extremes. */
export const SUN_DAY = 21

const DAYS_BEFORE = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]
const RAD = Math.PI / 180

export interface SunPosition {
  /** degrees above the horizon */
  altitude: number
  /** compass bearing towards the sun */
  azimuth: number
}

/** Where the sun is at a clock hour (13.5 = 1.30 pm), by NOAA's approximation (good to a fraction of a degree). */
export function sunPosition(month: number, hour: number, day = SUN_DAY): SunPosition {
  const dayOfYear = DAYS_BEFORE[month - 1] + day
  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1 + (hour - 12) / 24)
  const equationOfTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g))
  const declination =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g)
  const solarMinutes = hour * 60 + equationOfTime + 4 * LONGITUDE - 60 * UTC_OFFSET
  const hourAngle = (solarMinutes / 4 - 180) * RAD
  const latitude = LATITUDE * RAD

  const up =
    Math.sin(latitude) * Math.sin(declination) +
    Math.cos(latitude) * Math.cos(declination) * Math.cos(hourAngle)
  const azimuth = Math.atan2(
    -Math.sin(hourAngle) * Math.cos(declination),
    Math.sin(declination) * Math.cos(latitude) -
      Math.cos(declination) * Math.sin(latitude) * Math.cos(hourAngle),
  )
  return {
    altitude: Math.asin(Math.min(1, Math.max(-1, up))) / RAD,
    azimuth: (azimuth / RAD + 360) % 360,
  }
}

export interface SunPatch {
  window: PlanWindow
  /** the lit floor, one shape per area it crosses (plan metres) */
  polygons: Point[][]
}

/** Below this the sun barely clears the wall's thickness: nothing worth calling sunlight. */
const MIN_LIT_M2 = 0.05

/**
 * Cosine of the flattest angle to a window that still counts (about 85° off its normal): rays nearer than
 * that to the wall, sideways or from overhead, are caught by the wall's own thickness.
 */
const MIN_INCIDENCE = 0.08

/** The windows the sun is on: up, and in front of them. Where the light then lands is another matter. */
export function windowsInSun(
  windows: PlanWindow[],
  sun: SunPosition,
  facing: number,
  mirrored: boolean,
): PlanWindow[] {
  if (sun.altitude <= 0) return []
  const [x, y] = planDirection(sun.azimuth, facing, mirrored)
  const level = Math.cos(sun.altitude * RAD)
  return windows.filter(({ out }) => (x * out[0] + y * out[1]) * level > MIN_INCIDENCE)
}

/**
 * The floor each window lights: its shape thrown along the sun's rays, past the wall's inner face and
 * cut to the window's room. Neighbouring blocks, corridors and furniture are not considered.
 */
export function sunPatches(
  windows: PlanWindow[],
  daylight: Record<number, Area[]>,
  sun: SunPosition,
  facing: number,
  mirrored: boolean,
  wallThickness: number,
): SunPatch[] {
  if (sun.altitude <= 0) return []
  const toSun = planDirection(sun.azimuth, facing, mirrored)
  const run = 1 / Math.tan(sun.altitude * RAD)
  const half = wallThickness / 2

  return windowsInSun(windows, sun, facing, mirrored).flatMap((window) => {
    const { out, sill, head } = window
    const onFloor = (x: number, y: number, height: number): Point => [
      x - toSun[0] * height * run,
      y - toSun[1] * height * run,
    ]
    const shape = [
      onFloor(window.x1, window.y1, sill),
      onFloor(window.x2, window.y2, sill),
      onFloor(window.x2, window.y2, head),
      onFloor(window.x1, window.y1, head),
    ]
    const inside = clipHalfPlane(
      shape,
      [window.x1 - out[0] * half, window.y1 - out[1] * half],
      [-out[0], -out[1]],
    )
    const polygons = (daylight[window.room] ?? [])
      .map((area) => clipPolygon(inside, areaPolygon(area)))
      .filter((p) => p.length >= 3 && polygonArea(p) > 1e-4)
    const lit = polygons.reduce((sum, p) => sum + polygonArea(p), 0)
    return lit >= MIN_LIT_M2 ? [{ window, polygons }] : []
  })
}
