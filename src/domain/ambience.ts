import { z } from 'zod'

import type { AssetId } from './asset'

/** Looping effects over a picture that come with the app. */
export const AMBIENT_EFFECTS = [
  'rain',
  'storm',
  'lightning',
  'snow',
  'blizzard',
  'fog',
  'clouds',
  'leaves',
  'blossoms',
  'fireflies',
  'dust',
  'embers',
  'torch',
  'rays',
  'aurora',
  'stars',
  'vignette',
] as const
export type AmbientEffectName = (typeof AMBIENT_EFFECTS)[number]

/** One of those (`fx:rain`), or a video with transparency from the library (`asset:<id>`). */
export const AmbientRefSchema = z
  .string()
  .regex(new RegExp(`^(fx:(${AMBIENT_EFFECTS.join('|')})|asset:\\S+)$`))
export type AmbientRef = z.infer<typeof AmbientRefSchema>

export const ambientRef = (name: AmbientEffectName): AmbientRef => `fx:${name}`
export const ambientAssetRef = (id: AssetId): AmbientRef => `asset:${id}`
export const ambientName = (ref: AmbientRef): AmbientEffectName | null =>
  ref.startsWith('fx:') ? (ref.slice(3) as AmbientEffectName) : null
export const ambientAssetId = (ref: AmbientRef): AssetId | null =>
  ref.startsWith('asset:') ? ref.slice(6) : null

export const SceneEffectSchema = z.object({
  effect: AmbientRefSchema,
  /** 1–100. */
  opacity: z.int().min(1).max(100),
})
export type SceneEffect = z.infer<typeof SceneEffectSchema>

/** The effects of a scene or an encounter, all at once, each at most one time. */
export const SceneEffectsSchema = z
  .array(SceneEffectSchema)
  .refine((all) => new Set(all.map((e) => e.effect)).size === all.length, {
    message: 'an effect is either on or off',
  })

/** An effect put on or taken off by hand always takes this long. */
export const MANUAL_EFFECT_FADE_SECONDS = 2

/** Puts an effect on, changes its opacity, or takes it off (null). */
export function setEffect(
  effects: readonly SceneEffect[],
  effect: AmbientRef,
  opacity: number | null,
): SceneEffect[] {
  if (opacity === null) return effects.filter((e) => e.effect !== effect)
  if (effects.some((e) => e.effect === effect)) {
    return effects.map((e) => (e.effect === effect ? { effect, opacity } : e))
  }
  return [...effects, { effect, opacity }]
}

/** The scene on air was edited: only the effects the edit touched change. */
export function updateEffects(
  live: SceneEffect[],
  before: readonly SceneEffect[],
  after: readonly SceneEffect[],
): SceneEffect[] {
  const opacityIn = (all: readonly SceneEffect[], ref: AmbientRef) =>
    all.find((e) => e.effect === ref)?.opacity ?? null
  return [...new Set([...before, ...after].map((e) => e.effect))]
    .filter((ref) => opacityIn(before, ref) !== opacityIn(after, ref))
    .reduce((effects, ref) => setEffect(effects, ref, opacityIn(after, ref)), live)
}

/** Ways to cover the screen and open it on a battle, instead of a crossfade. */
export const TRANSITIONS = [
  'iris',
  'star-iris',
  'slash-wipe',
  'shatter-wipe',
  'blinds',
  'diamond-wipe',
  'pixel-dissolve',
  'burn-away',
  'glitch-wipe',
  'crt-off',
] as const
export const TransitionSchema = z.enum(TRANSITIONS)
export type Transition = z.infer<typeof TransitionSchema>
