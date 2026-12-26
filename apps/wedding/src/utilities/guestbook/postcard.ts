/**
 * Original pixel art: the small view of the garden on a guest's phone. The newlyweds under their arch
 * say welcome; from then on it is the guest's own character standing there.
 */
import type { GuestbookAvatar } from '@/interfaces/Guestbook.model'
import { drawPartner, STAND } from './couple'
import { floralArch } from './entrance'
import { roseBush, hedge, tuft } from './flora'
import { cloud, daisy, sky, woodland } from './garden'
import { APART } from './moments'
import { brush, noise } from './paint'
import { P } from './palette'
import { drawAvatar, type Stance } from './sprite'

/**
 * In art pixels, and wider than any phone shows: the picture is centred and its sides cut off. The
 * guest stands `guest` from its left.
 */
export const POSTCARD = { width: 216, welcome: 66, scene: 60, guest: 66 }
/** Where the feet are, up from the bottom: a guest's leave room for their name, as on the wall. */
const FEET = { welcome: 5, scene: 11 }

/** The still part. The welcome has the arch in it and is taller for that. */
export function paintPostcard(ctx: CanvasRenderingContext2D, welcome: boolean): void {
  const b = brush(ctx)
  const { width } = POSTCARD
  const height = welcome ? POSTCARD.welcome : POSTCARD.scene
  const lawn = 8 + (welcome ? FEET.welcome : FEET.scene)
  const ground = height - lawn
  sky(b, width, ground)
  cloud(b, width * 0.25, ground * 0.36, 7)
  cloud(b, width * 0.73, ground * 0.3, 8)
  woodland(b, width, ground)
  hedge(b, 0, ground - 8, width, 9, 5)
  for (let x = 9, i = 0; x < width; x += 24, i++) roseBush(b, x, ground - 7, 7, 4, 900 + i)

  const [lit, plain, base, shade] = P.lawn
  b.rect(base, 0, ground, width, lawn)
  for (let x = 0; x < width; x += 32) b.rect(plain, x, ground, 16, lawn)
  b.rect(shade, 0, ground, width, 1)
  for (let i = 0; i < 36; i++) {
    const [x, y] = [noise(i * 3, width - 4), ground + 3 + noise(i * 3 + 1, lawn - 5)]
    if (i % 3) tuft(b, i % 2 ? shade : lit, x, y)
    else daisy(b, i % 2 ? P.ivory[0] : P.rose[1], x + 1, y)
  }
  if (!welcome) return
  floralArch(b, { cx: width / 2, half: 38, spring: height - 32, rise: 23, foot: height - 3 })
}

/** Whoever is in it, on top of the still part. */
export function drawPostcard(
  ctx: CanvasRenderingContext2D,
  avatar: GuestbookAvatar | null,
  stance: Stance,
  /** How far off the ground a guest is; their shadow stays on it. */
  lift = 0,
): void {
  const { width } = POSTCARD
  if (avatar) {
    const foot = POSTCARD.scene - FEET.scene
    ctx.fillStyle = P.shadow
    ctx.fillRect(POSTCARD.guest - 8, foot - 1, 16, 3)
    drawAvatar(ctx, avatar, POSTCARD.guest, foot - lift, 1, stance)
    return
  }
  const foot = POSTCARD.welcome - FEET.welcome
  ctx.fillStyle = P.shadow
  ctx.fillRect(width / 2 - 26, foot - 1, 52, 3)
  const pose = { ...STAND, arm: 'reach' as const, blink: stance.blink }
  drawPartner(ctx, 'groom', pose, width / 2 + APART, foot, 1)
  drawPartner(ctx, 'bride', pose, width / 2 - APART, foot, 1)
}
