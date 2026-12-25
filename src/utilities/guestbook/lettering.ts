/** The wall's lettering: its fonts, the title ribbon and the small cream signs. */
import type { Box } from './bubbles'

export const FONT = "'Nunito', 'Noto Sans SC', 'PingFang SC', system-ui, sans-serif"
/** The couple's title is set like their stationery, in a serif the device already has. */
export const TITLE_FONT = "Georgia, 'Times New Roman', 'Songti SC', 'Noto Serif SC', serif"

export const STATIONERY = {
  paper: '#fbf1d6',
  paperShade: '#d9c398',
  gilt: '#c9a45c',
  script: '#4a3526',
  shadow: 'rgba(16, 30, 38, 0.3)',
}

export function roundBox(ctx: CanvasRenderingContext2D, box: Box, radius: number): void {
  ctx.beginPath()
  ctx.roundRect(box.x, box.y, box.width, box.height, radius)
  ctx.fill()
}

/** Sets the type for a ribbon's words, and gives the width of its face. */
function fitRibbon(
  ctx: CanvasRenderingContext2D,
  text: string,
  size: number,
  maxWidth: number,
): number {
  ctx.font = `700 ${size}px ${TITLE_FONT}`
  // long words are set smaller before they are ever squeezed
  const fit = Math.max(0.6, Math.min(1, maxWidth / ctx.measureText(text).width))
  ctx.font = `700 ${Math.round(size * fit)}px ${TITLE_FONT}`
  return Math.min(maxWidth, ctx.measureText(text).width) + size * 1.6
}

type Ribbon = [text: string, x: number, y: number, size: number, maxWidth: number]

/** The room a ribbon's face takes. */
export function ribbonBox(ctx: CanvasRenderingContext2D, ...[text, x, y, size, max]: Ribbon): Box {
  const width = fitRibbon(ctx, text, size, max)
  return { x: x - width / 2, y: y - size * 0.75, width, height: size * 1.5 }
}

/** Words on a cream ribbon with forked tails, centred on (`x`, `y`). */
export function ribbon(
  ctx: CanvasRenderingContext2D,
  ...[text, x, y, size, maxWidth]: Ribbon
): void {
  const width = fitRibbon(ctx, text, size, maxWidth)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const height = size * 1.5
  const top = y - height / 2
  const drop = size * 0.34
  // the tails hang a little lower, behind the face
  ctx.fillStyle = STATIONERY.paperShade
  for (const side of [-1, 1]) {
    const inner = x + side * (width / 2 - size * 0.6)
    const outer = x + side * (width / 2 + size)
    ctx.beginPath()
    ctx.moveTo(inner, top + drop)
    ctx.lineTo(outer, top + drop)
    ctx.lineTo(outer - side * size * 0.45, top + drop + height / 2)
    ctx.lineTo(outer, top + drop + height)
    ctx.lineTo(inner, top + drop + height)
    ctx.fill()
  }
  ctx.fillStyle = STATIONERY.shadow
  ctx.fillRect(x - width / 2 + 3, top + 4, width, height)
  ctx.fillStyle = STATIONERY.paper
  ctx.fillRect(x - width / 2, top, width, height)
  ctx.fillStyle = STATIONERY.gilt
  ctx.fillRect(x - width / 2 + 5, top + 4, width - 10, 2)
  ctx.fillRect(x - width / 2 + 5, top + height - 6, width - 10, 2)
  ctx.fillStyle = STATIONERY.script
  ctx.fillText(text, x, y + 1, maxWidth)
}

/** A small cream sign with a gilt edge, a row for each of `lines`, centred on (`x`, `y`). */
export function sign(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  x: number,
  y: number,
  size: number,
  maxWidth: number,
): void {
  ctx.font = `700 ${size}px ${TITLE_FONT}`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const widest = Math.max(...lines.map((line) => ctx.measureText(line).width))
  const width = Math.min(maxWidth, widest) + size * 1.2
  const height = size * (1.45 + (lines.length - 1) * 1.2)
  ctx.fillStyle = STATIONERY.gilt
  roundBox(ctx, { x: x - width / 2, y: y - height / 2, width, height }, size * 0.35)
  ctx.fillStyle = STATIONERY.paper
  const face = { x: x - width / 2 + 2, y: y - height / 2 + 2, width: width - 4, height: height - 4 }
  roundBox(ctx, face, size * 0.3)
  ctx.fillStyle = STATIONERY.script
  lines.forEach((line, i) => {
    ctx.fillText(line, x, y + 1 + (i - (lines.length - 1) / 2) * size * 1.2, maxWidth)
  })
}
