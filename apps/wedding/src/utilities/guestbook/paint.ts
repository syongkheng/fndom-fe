/**
 * Drawing in art pixels. The still scenery is painted small, whole squares only, and blown up
 * unsmoothed, so every stone and leaf sits on one pixel grid.
 */
export interface Brush {
  rect(color: string, x: number, y: number, w: number, h: number): void
  dot(color: string, x: number, y: number): void
  /** A filled ellipse with a stepped edge; rows from `base` down are left out. */
  oval(color: string, cx: number, cy: number, rx: number, ry: number, base?: number): void
}

export function brush(ctx: CanvasRenderingContext2D): Brush {
  const rect = (color: string, x: number, y: number, w: number, h: number) => {
    const left = Math.round(x)
    const top = Math.round(y)
    ctx.fillStyle = color
    ctx.fillRect(left, top, Math.round(x + w) - left, Math.round(y + h) - top)
  }
  return {
    rect,
    dot: (color, x, y) => rect(color, x, y, 1, 1),
    oval(color, cx, cy, rx, ry, base = Infinity) {
      const rows = Math.round(ry)
      for (let row = -rows; row < rows; row++) {
        const y = Math.round(cy) + row
        if (y >= base) break
        const half = rx * Math.sqrt(Math.max(0, 1 - ((row + 0.5) / rows) ** 2))
        const left = Math.round(cx - half)
        const right = Math.round(cx + half)
        if (right > left) rect(color, left, y, right - left, 1)
      }
    },
  }
}

/** Something painted once on a canvas of its own, its foot at (`x`, `y`) there. */
export interface Stamp {
  image: HTMLCanvasElement
  x: number
  y: number
}

export function stamp(
  width: number,
  height: number,
  x: number,
  y: number,
  paint: (b: Brush) => void,
): () => Stamp | null {
  let made: Stamp | null = null
  return () => {
    if (made) return made
    const image = document.createElement('canvas')
    image.width = width
    image.height = height
    const ctx = image.getContext('2d')
    if (!ctx) return null
    paint(brush(ctx))
    return (made = { image, x, y })
  }
}

/** The same "random" number for the same `n`, so nothing reshuffles on a resize. */
export function noise(n: number, size: number): number {
  let hash = Math.imul(n + 1, 0x9e3779b1)
  hash = Math.imul(hash ^ (hash >>> 15), 0x85ebca6b)
  return ((hash ^ (hash >>> 13)) >>> 0) % size
}
