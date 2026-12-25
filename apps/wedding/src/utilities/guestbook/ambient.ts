/**
 * The small things that move: petals on the air, butterflies (fireflies after dark) and twinkling
 * lights. All of it follows the clock, so nothing is kept between frames, and it stays still for
 * anyone who asks for less motion.
 */
import { archLights } from './entrance'
import { pavilionBox, pixel, toArt } from './garden'
import { noise } from './paint'
import { P } from './palette'
import { pavilionLights } from './pavilion'
import type { WorldLayout } from './world'

const lessMotion =
  typeof window !== 'undefined' && window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null

/** Whether this screen's owner asked for less motion. */
export const prefersStill = () => lessMotion?.matches ?? false

const PETAL = ['#f8c5cc', '#fdf3df', '#ea9bab']
const WINGS = ['#ffd65a', '#f7a8d8', '#9fd8ff', '#fff4d6']

export function drawAmbient(
  ctx: CanvasRenderingContext2D,
  layout: WorldLayout,
  size: { width: number; height: number },
  timeMs: number,
  /** How far into evening it is, 0 to 1. */
  dusk = 0,
): void {
  if (prefersStill()) return
  const u = pixel(layout)
  const fill = (color: string, x: number, y: number, w: number, h: number) => {
    ctx.fillStyle = color
    ctx.fillRect(Math.round(x) * u, Math.round(y) * u, w * u, h * u)
  }

  const lights = [...archLights(layout), ...pavilionLights(toArt(pavilionBox(layout), u))]
  for (const [i, { x, y }] of lights.entries()) {
    const glow = Math.sin(timeMs / 520 + i * 2.4)
    if (glow < 0.35) continue
    fill(`rgba(255, 226, 150, ${(glow - 0.35) * 0.5})`, x - 1, y - 1, 4, 4)
    fill(P.gold[0], x, y, 2, 2)
  }

  const width = size.width / u
  const height = size.height / u
  const petals = Math.round((width * height) / 4600)
  for (let i = 0; i < petals; i++) {
    const fall = height + 14
    const y = ((noise(i + 50, 1000) / 1000) * fall + (timeMs / 1000) * (5 + noise(i, 6))) % fall
    const x = (noise(i + 9, 1000) / 1000) * width + Math.sin(timeMs / 1500 + i) * 6
    const flat = Math.floor(timeMs / 420 + i) % 2 === 0
    fill(PETAL[i % PETAL.length], x, y - 7, flat ? 2 : 1, flat ? 1 : 2)
  }

  if (dusk > 0.5) {
    for (let i = 0; i < 26; i++) {
      const pulse = Math.sin(timeMs / 640 + i * 1.7)
      if (pulse < 0) continue
      const x = (noise(i + 3, 1000) / 1000) * width + Math.sin(timeMs / 1900 + i) * 9
      const y = height * (0.34 + noise(i + 11, 62) / 100) + Math.cos(timeMs / 1300 + i * 2) * 7
      fill(`rgba(214, 255, 130, ${pulse * 0.28 * dusk})`, x - 1, y - 1, 3, 3)
      fill(`rgba(246, 255, 190, ${(0.4 + pulse * 0.6) * dusk})`, x, y, 1, 1)
    }
    return
  }

  const roam: [number, number][] = [
    [0.09, 0.5],
    [0.9, 0.66],
    [0.36, 0.9],
    [0.66, 0.36],
  ]
  for (const [i, [across, down]] of roam.entries()) {
    const x = width * across + Math.sin(timeMs / 2100 + i * 2) * 18 + Math.sin(timeMs / 430 + i) * 3
    const y = height * down + Math.cos(timeMs / 1500 + i) * 9 + Math.sin(timeMs / 290 + i) * 2
    const span = Math.floor(timeMs / 130 + i) % 2 ? 2 : 1
    fill(WINGS[i], x - span, y, span, 2)
    fill(WINGS[i], x + 1, y, span, 2)
    fill('#3a2f35', x, y, 1, 3)
  }
}
