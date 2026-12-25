/**
 * Turns a selfie into three colours, entirely on the phone: the picture is drawn to a canvas, fixed
 * regions under the face guide are averaged and each average is snapped to the palette.
 * Nothing here sends the picture anywhere.
 */
import { CLOTHES_PALETTE, HAIR_PALETTE, SKIN_PALETTE } from '@/constants/Guestbook'

export const PHOTO_WIDTH = 240
export const PHOTO_HEIGHT = 320

/** Regions as fractions of the 3:4 crop: [x, y, width, height]. */
export const FACE_GUIDE = {
  hair: [[0.38, 0.14, 0.24, 0.07]],
  skin: [
    [0.34, 0.45, 0.11, 0.08],
    [0.55, 0.45, 0.11, 0.08],
  ],
  clothes: [[0.3, 0.84, 0.4, 0.12]],
} as const

/** Without the white, the last of them: a pale wall behind the head would turn everyone's hair white. */
const HAIR = HAIR_PALETTE.slice(0, -1)

export type Region = readonly [number, number, number, number]
type Rgb = [number, number, number]

export function averageColor(
  data: Uint8ClampedArray,
  width: number,
  height: number,
  regions: readonly Region[],
): Rgb {
  const sum: Rgb = [0, 0, 0]
  let count = 0
  for (const [rx, ry, rw, rh] of regions) {
    const x1 = Math.min(width, Math.round((rx + rw) * width))
    const y1 = Math.min(height, Math.round((ry + rh) * height))
    for (let y = Math.round(ry * height); y < y1; y++) {
      for (let x = Math.round(rx * width); x < x1; x++) {
        const i = (y * width + x) * 4
        sum[0] += data[i]
        sum[1] += data[i + 1]
        sum[2] += data[i + 2]
        count++
      }
    }
  }
  return count ? (sum.map((v) => Math.round(v / count)) as Rgb) : [0, 0, 0]
}

/** Nearest palette entry, weighting channels roughly as the eye does ("redmean"). */
export function snapToPalette(rgb: Rgb, palette: readonly string[]): string {
  let best = palette[0]
  let bestDistance = Infinity
  for (const hex of palette) {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    const red = (r + rgb[0]) / 2
    const distance =
      (2 + red / 256) * (r - rgb[0]) ** 2 +
      4 * (g - rgb[1]) ** 2 +
      (2 + (255 - red) / 256) * (b - rgb[2]) ** 2
    if (distance < bestDistance) {
      best = hex
      bestDistance = distance
    }
  }
  return best
}

export function colorsFromPixels(data: Uint8ClampedArray, width: number, height: number) {
  const sample = (regions: readonly Region[]) => averageColor(data, width, height, regions)
  return {
    skinColor: snapToPalette(sample(FACE_GUIDE.skin), SKIN_PALETTE),
    hairColor: snapToPalette(sample(FACE_GUIDE.hair), HAIR),
    topColor: snapToPalette(sample(FACE_GUIDE.clothes), CLOTHES_PALETTE),
  }
}

/** Decodes with the camera's EXIF rotation applied. */
async function decode(file: File): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === 'function') {
    try {
      return await createImageBitmap(file, { imageOrientation: 'from-image' })
    } catch {
      // some browsers reject the option or the format here; <img> below still honours EXIF
    }
  }
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
    return image
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Centre-crops the photo to 3:4 onto `canvas` (mirrored, like the front camera) and reads it. */
export async function readSelfie(file: File, canvas: HTMLCanvasElement) {
  const image = await decode(file)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('Canvas is not available')
  canvas.width = PHOTO_WIDTH
  canvas.height = PHOTO_HEIGHT
  const scale = Math.max(PHOTO_WIDTH / image.width, PHOTO_HEIGHT / image.height)
  const sw = PHOTO_WIDTH / scale
  const sh = PHOTO_HEIGHT / scale
  ctx.translate(PHOTO_WIDTH, 0)
  ctx.scale(-1, 1)
  ctx.drawImage(
    image,
    (image.width - sw) / 2,
    (image.height - sh) / 2,
    sw,
    sh,
    0,
    0,
    PHOTO_WIDTH,
    PHOTO_HEIGHT,
  )
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  if ('close' in image) image.close()
  return colorsFromPixels(
    ctx.getImageData(0, 0, PHOTO_WIDTH, PHOTO_HEIGHT).data,
    PHOTO_WIDTH,
    PHOTO_HEIGHT,
  )
}
