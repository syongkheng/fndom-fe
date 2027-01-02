import type { Area, Point } from '@/constants/houseplan/floorplan'

const EPS = 1e-9

const cross = (a: Point, b: Point, p: Point) =>
  (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])

/** Positive when the corners run from +x towards +y. */
export function signedArea(polygon: Point[]): number {
  let sum = 0
  polygon.forEach(([x1, y1], i) => {
    const [x2, y2] = polygon[(i + 1) % polygon.length]
    sum += x1 * y2 - x2 * y1
  })
  return sum / 2
}

export const polygonArea = (polygon: Point[]) => Math.abs(signedArea(polygon))

/** The centre of area, not the average of the corners. */
export function centroid(polygon: Point[]): Point {
  const area = signedArea(polygon)
  let x = 0
  let y = 0
  polygon.forEach(([x1, y1], i) => {
    const [x2, y2] = polygon[(i + 1) % polygon.length]
    const k = x1 * y2 - x2 * y1
    x += (x1 + x2) * k
    y += (y1 + y2) * k
  })
  return [x / (6 * area), y / (6 * area)]
}

export const areaPolygon = ([x0, y0, x1, y1]: Area): Point[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
]

/** The part of `polygon` on the side of the line a→b that `keep` says (1 or -1). */
function clipLine(polygon: Point[], a: Point, b: Point, keep: number): Point[] {
  const out: Point[] = []
  polygon.forEach((p, i) => {
    const q = polygon[(i + 1) % polygon.length]
    const dp = keep * cross(a, b, p)
    const dq = keep * cross(a, b, q)
    if (dp >= -EPS) out.push(p)
    if ((dp >= -EPS) !== (dq >= -EPS)) {
      const t = dp / (dp - dq)
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t])
    }
  })
  return out
}

/** The part of `polygon` on the side of the line through `at` that `normal` points to. */
export function clipHalfPlane(polygon: Point[], at: Point, normal: Point): Point[] {
  const along: Point = [at[0] - normal[1], at[1] + normal[0]]
  const inner: Point = [at[0] + normal[0], at[1] + normal[1]]
  return clipLine(polygon, at, along, Math.sign(cross(at, along, inner)))
}

/** The part of `polygon` inside the convex polygon `clip` (Sutherland–Hodgman). */
export function clipPolygon(polygon: Point[], clip: Point[]): Point[] {
  const keep = Math.sign(signedArea(clip))
  return clip.reduce(
    (out, a, i) => (out.length ? clipLine(out, a, clip[(i + 1) % clip.length], keep) : out),
    polygon,
  )
}
