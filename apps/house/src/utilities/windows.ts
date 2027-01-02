import type { PlanWindow, Wall } from '@/constants/houseplan/floorplan'

/** Walls drawn by hand snap to the plan's coordinates; this forgives rounding only. */
const ON_LINE = 0.01
const MIN_SPAN = 0.1

const sorted = (a: number, b: number): [number, number] => (a < b ? [a, b] : [b, a])

/** What is left of one window: the stretches of it that still have a solid wall under them. */
function spansOf(window: PlanWindow, walls: Wall[]): PlanWindow[] {
  const horizontal = Math.abs(window.y1 - window.y2) < ON_LINE
  const line = horizontal ? window.y1 : window.x1
  const [from, to] = horizontal ? sorted(window.x1, window.x2) : sorted(window.y1, window.y2)
  const onLine = (a: number, b: number) =>
    Math.abs(a - line) < ON_LINE && Math.abs(b - line) < ON_LINE

  const covered = walls
    .filter((w) => w.kind === 'wall' && (horizontal ? onLine(w.y1, w.y2) : onLine(w.x1, w.x2)))
    .map((w) => (horizontal ? sorted(w.x1, w.x2) : sorted(w.y1, w.y2)))
    .map(([a, b]): [number, number] => [Math.max(a, from), Math.min(b, to)])
    .filter(([a, b]) => b > a)
    .sort(([a], [b]) => a - b)

  const joined: [number, number][] = []
  for (const [a, b] of covered) {
    const last = joined[joined.length - 1]
    if (last && a <= last[1] + ON_LINE) last[1] = Math.max(last[1], b)
    else joined.push([a, b])
  }
  return joined
    .filter(([a, b]) => b - a >= MIN_SPAN)
    .map(([a, b]) => (horizontal ? { ...window, x1: a, x2: b } : { ...window, y1: a, y2: b }))
}

/**
 * The windows as they are now: erasing a wall (or cutting a door into it) takes its window along. A flat
 * whose main bedroom has a solid side wall (`sideWindow` false) is without that one.
 */
export const visibleWindows = (
  windows: PlanWindow[],
  walls: Wall[],
  sideWindow = true,
): PlanWindow[] => windows.filter((w) => sideWindow || !w.side).flatMap((w) => spansOf(w, walls))
