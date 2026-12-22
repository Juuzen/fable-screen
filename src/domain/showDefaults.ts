import { z } from 'zod'

import { DEFAULT_HEADING_LOOK, HeadingLookSchema } from './heading'

/** Longest crossfade between two pictures on the player screen. */
export const MAX_PICTURE_FADE_SECONDS = 10
/** Longest fade of the music. */
export const MAX_FADE_SECONDS = 30

export const PictureFadeSchema = z.number().min(0).max(MAX_PICTURE_FADE_SECONDS)
export const FadeSecondsSchema = z.number().min(0).max(MAX_FADE_SECONDS)

/**
 * The fades used by whatever sets none of its own. Everything has one fade: when it takes the
 * place of something else the change lasts as long as its fade; when it leaves and nothing
 * follows, it leaves with its own. 0 means a cut.
 */
export const ShowDefaultsSchema = z.object({
  /** Scenes and encounters taking the screen. */
  fadeSeconds: PictureFadeSchema,
  /** Music. */
  musicFadeSeconds: FadeSecondsSchema,
  /** Titles and subtitles of the scenes. Older settings have none. */
  heading: HeadingLookSchema.default(DEFAULT_HEADING_LOOK),
})
export type ShowDefaults = z.infer<typeof ShowDefaultsSchema>

export const DEFAULT_SHOW_DEFAULTS: ShowDefaults = {
  fadeSeconds: 1,
  musicFadeSeconds: 2,
  heading: DEFAULT_HEADING_LOOK,
}
