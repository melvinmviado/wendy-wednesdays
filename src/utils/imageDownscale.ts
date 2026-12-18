/** Longest side after shrinking. The avatar is cropped to 256 px, so this leaves plenty to crop from. */
export const DOWNSCALE_MAX_SIDE = 2048

/** The size an image of w x h shrinks to so its longest side is at most `max` (never enlarged). */
export function fitWithin(w: number, h: number, max = DOWNSCALE_MAX_SIDE): { width: number; height: number } {
  const scale = Math.min(1, max / Math.max(w, h))
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) }
}

/**
 * Shrinks a large photo (a 24-50 MP phone camera shot) to a JPEG whose longest side is
 * DOWNSCALE_MAX_SIDE, in the browser with a canvas. No dependency. Resolves null when the browser
 * can't decode or draw it, so the caller falls back to its size message.
 */
export async function downscaleImage(file: Blob, max = DOWNSCALE_MAX_SIDE): Promise<File | null> {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') return null
  try {
    const bitmap = await createImageBitmap(file)
    const { width, height } = fitWithin(bitmap.width, bitmap.height, max)
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return null
    ctx.drawImage(bitmap, 0, 0, width, height)
    bitmap.close?.()
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.9))
    return blob ? new File([blob], 'photo.jpg', { type: 'image/jpeg' }) : null
  } catch {
    return null
  }
}
