import { PIXEL_EFFECT_ROWS } from '../pixelfx/manifest'

/** A pixel-art effect that can go on a timeline. */
export type PixelEffect = {
  /** `fire/meteor`: its category and its name. */
  id: string
  category: string
  width: number
  height: number
  origin: { x: number; y: number }
  durationMs: number
  loop: boolean
  anchor: 'feet' | 'body'
  peakMs: number
  palette: readonly string[] | null
}

export const PIXEL_EFFECTS: readonly PixelEffect[] = PIXEL_EFFECT_ROWS.map(
  ([id, width, height, x, y, durationMs, loop, anchor, peakMs, palette]) => ({
    id,
    category: id.slice(0, id.indexOf('/')),
    width,
    height,
    origin: { x, y },
    durationMs,
    loop,
    anchor,
    peakMs,
    palette,
  }),
)

const byId = new Map(PIXEL_EFFECTS.map((e) => [e.id, e]))
export const pixelEffect = (id: string): PixelEffect | undefined => byId.get(id)
export const PIXEL_CATEGORIES = [...new Set(PIXEL_EFFECTS.map((e) => e.category))]
