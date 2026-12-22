import { describe, expect, it } from 'vitest'

import { clampFraming, DEFAULT_FRAMING, SceneMediaSchema, zoomAt } from '.'

describe('framing', () => {
  it('leaves pictures of older scenes as they were', () => {
    expect(SceneMediaSchema.parse({ assetId: 'a', videoAudio: false }).framing).toEqual(
      DEFAULT_FRAMING,
    )
  })

  it('keeps still the point under the pointer while sizing', () => {
    const next = zoomAt({ ...DEFAULT_FRAMING, x: 100 }, 2, { x: 300, y: -50 })
    // The point was 200 px right of the picture's centre: now 400.
    expect(next).toMatchObject({ scale: 2, x: -100, y: 50 })
  })

  it('stays within its limits', () => {
    expect(
      clampFraming({ ...DEFAULT_FRAMING, x: 9999, y: -9999, scale: 100, rotation: 270 }),
    ).toMatchObject({ x: 1920, y: -1080, scale: 8, rotation: -90 })
  })
})
