import { z } from 'zod'

/** Longest crossfade between two scenes on the player screen. */
export const MAX_TRANSITION_SECONDS = 10
/** Longest fade of a scene's music. */
export const MAX_FADE_SECONDS = 30

export const TransitionSecondsSchema = z.number().min(0).max(MAX_TRANSITION_SECONDS)
export const FadeSecondsSchema = z.number().min(0).max(MAX_FADE_SECONDS)

/**
 * Timings every scene uses unless it sets its own. 0 means "no fade": a cut, or music that
 * starts and stops at once.
 */
export const ShowDefaultsSchema = z.object({
  /** Crossfade of the picture when a scene goes live. */
  transitionSeconds: TransitionSecondsSchema,
  /** Music of a scene rising from silence. */
  fadeInSeconds: FadeSecondsSchema,
  /** Music sinking into silence (the next scene has none). */
  fadeOutSeconds: FadeSecondsSchema,
  /** One track giving way to another. */
  crossfadeSeconds: FadeSecondsSchema,
})
export type ShowDefaults = z.infer<typeof ShowDefaultsSchema>

export const DEFAULT_SHOW_DEFAULTS: ShowDefaults = {
  transitionSeconds: 1,
  fadeInSeconds: 2,
  fadeOutSeconds: 2,
  crossfadeSeconds: 2,
}
