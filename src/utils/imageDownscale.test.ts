import { describe, expect, it } from 'vitest'
import { downscaleImage, fitWithin } from './imageDownscale'

describe('fitWithin', () => {
  it('shrinks the longest side to the cap and keeps the shape', () => {
    expect(fitWithin(8064, 6048)).toEqual({ width: 2048, height: 1536 })
    expect(fitWithin(3000, 4000, 1000)).toEqual({ width: 750, height: 1000 })
  })
  it('never enlarges', () => expect(fitWithin(640, 480)).toEqual({ width: 640, height: 480 }))
})

describe('downscaleImage', () => {
  it('resolves null when the browser cannot decode (no createImageBitmap in jsdom)', async () => {
    expect(await downscaleImage(new Blob(['x'], { type: 'image/jpeg' }))).toBeNull()
  })
})
