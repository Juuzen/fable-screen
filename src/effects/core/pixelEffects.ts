import { PIXEL_EFFECT_ROWS } from '../pixelfx/manifest'

/** Pixel art is drawn at a sixth of the stage, like everything in pixels on it. */
export const PIXEL_SCALE = 6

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
  /** Drawn from who strikes: how far ahead of the origin the target stands, in its pixels. */
  reach: number
  palette: readonly string[] | null
}

/** From `act.target` in the originals; the ones without it, measured on their pictures. */
const REACH: Readonly<Record<string, number>> = {
  'arcane/arcane-beam': 186,
  'arcane/arcane-missiles': 152,
  'ice/ice-spikes': 100,
  'melee/claw-swipe': 58,
  'melee/dagger-flurry': 60,
  'melee/double-slash': 62,
  'melee/hammer-smash': 66,
  'melee/heavy-cleave': 66,
  'melee/scythe-reap': 66,
  'melee/spear-sweep': 62,
  'melee/spin-slash': 60,
  'melee/sword-slash': 58,
  'melee/thrust': 80,
  'melee/uppercut': 44,
  'melee/whip-crack': 94,
  'nature/boulder': 100,
  'shadow/life-steal': 104,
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
    reach: REACH[id] ?? 0,
    palette,
  }),
)

const byId = new Map(PIXEL_EFFECTS.map((e) => [e.id, e]))
export const pixelEffect = (id: string): PixelEffect | undefined => byId.get(id)
export const PIXEL_CATEGORIES = [...new Set(PIXEL_EFFECTS.map((e) => e.category))]
