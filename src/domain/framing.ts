import { z } from 'zod'

import { FIELD_HEIGHT, FIELD_WIDTH, normalizeRotation } from './placement'

export const MIN_FRAMING_SCALE = 0.1
export const MAX_FRAMING_SCALE = 8

/**
 * How a scene's picture sits in the 16:9 screen: moved (stage px), sized and turned around its
 * centre, starting from the picture covering the whole screen. It never moves on air.
 */
export const FramingSchema = z.object({
  x: z.number().min(-FIELD_WIDTH).max(FIELD_WIDTH),
  y: z.number().min(-FIELD_HEIGHT).max(FIELD_HEIGHT),
  scale: z.number().min(MIN_FRAMING_SCALE).max(MAX_FRAMING_SCALE),
  rotation: z.number().min(-180).max(180),
  flipX: z.boolean(),
  flipY: z.boolean(),
})
export type Framing = z.infer<typeof FramingSchema>

/** The picture as uploaded, covering the screen. */
export const DEFAULT_FRAMING: Framing = {
  x: 0,
  y: 0,
  scale: 1,
  rotation: 0,
  flipX: false,
  flipY: false,
}

const clamp = (value: number, max: number, min = -max) => Math.min(Math.max(value, min), max)

export function clampFraming(f: Framing): Framing {
  return {
    ...f,
    x: Math.round(clamp(f.x, FIELD_WIDTH)),
    y: Math.round(clamp(f.y, FIELD_HEIGHT)),
    scale: Math.round(clamp(f.scale, MAX_FRAMING_SCALE, MIN_FRAMING_SCALE) * 1000) / 1000,
    rotation: Math.round(normalizeRotation(f.rotation)),
  }
}

/** Resizes keeping still the stage point under the pointer (measured from the centre). */
export function zoomAt(f: Framing, factor: number, point: { x: number; y: number }): Framing {
  const { scale } = clampFraming({ ...f, scale: f.scale * factor })
  const ratio = scale / f.scale
  return clampFraming({
    ...f,
    scale,
    x: point.x - (point.x - f.x) * ratio,
    y: point.y - (point.y - f.y) * ratio,
  })
}

export const isDefaultFraming = (f: Framing) =>
  f.x === 0 && f.y === 0 && f.scale === 1 && f.rotation === 0 && !f.flipX && !f.flipY
