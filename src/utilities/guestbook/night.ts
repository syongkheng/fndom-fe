/**
 * The evening: a blue dusk over the garden with stars in it, cut away round every lamp and warmed
 * there. Painted once in art pixels and laid over the scene as the light goes.
 */
import { noise } from './paint'
import type { Area } from './world'

export interface Lamp {
  x: number
  y: number
  radius: number
  /** 0 to 1. */
  strength: number
  /** How many times wider than it is tall: a long light, as bright along most of its length. */
  spread?: number
  /** How much colour the light casts, if not as much as its strength. */
  warmth?: number
}

export function paintNight(
  width: number,
  height: number,
  lamps: Lamp[],
  /** How far down the stars reach, and what they must not be painted over. */
  sky: number,
  roof: Area,
): HTMLCanvasElement | null {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  // not so dark that faces are lost in it
  ctx.fillStyle = 'rgba(18, 24, 74, 0.46)'
  ctx.fillRect(0, 0, width, height)

  for (let i = 0; i < (width * sky) / 150; i++) {
    const x = noise(i * 3 + 1, width)
    const y = noise(i * 3 + 2, Math.max(1, Math.round(sky)))
    if (x > roof.x && x < roof.x + roof.width && y > roof.y) continue
    ctx.fillStyle = i % 6 === 0 ? '#fff6d8' : 'rgba(255, 246, 216, 0.6)'
    ctx.fillRect(x, y, i % 13 === 0 ? 2 : 1, 1)
  }

  const pool = ({ x, y, radius, spread = 1 }: Lamp, colour: (share: number) => string) => {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
    glow.addColorStop(0, colour(1))
    glow.addColorStop(0.55, colour(spread === 1 ? 0.6 : 1))
    glow.addColorStop(1, colour(0))
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(spread, 1)
    ctx.fillStyle = glow
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2)
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'destination-out'
  for (const lamp of lamps) pool(lamp, (share) => `rgba(0, 0, 0, ${0.75 * share * lamp.strength})`)
  ctx.globalCompositeOperation = 'source-over'
  for (const lamp of lamps) {
    pool(lamp, (share) => `rgba(255, 170, 72, ${0.24 * share * (lamp.warmth ?? lamp.strength)})`)
  }
  return canvas
}
