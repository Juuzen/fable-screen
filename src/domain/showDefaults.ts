import { z } from 'zod'

import { TransitionSchema } from './ambience'
import { FadeSecondsSchema, PictureFadeSchema } from './fades'
import { DEFAULT_HEADING_LOOK, HeadingLookSchema } from './heading'

/**
 * The fades used by whatever sets none of its own. Everything has one fade: when it takes the
 * place of something else the change lasts as long as its fade; when it leaves and nothing
 * follows, it leaves with its own. 0 means a cut.
 */
export const ShowDefaultsSchema = z.object({
  /** Scenes and encounters taking the screen. */
  fadeSeconds: PictureFadeSchema,
  /** Music and ambient sounds. */
  musicFadeSeconds: FadeSecondsSchema,
  /** How encounters take the screen; null = with their crossfade. */
  transition: TransitionSchema.nullable().default(null),
  /** Titles and subtitles of the scenes. Older settings have none. */
  heading: HeadingLookSchema.default(DEFAULT_HEADING_LOOK),
})
export type ShowDefaults = z.infer<typeof ShowDefaultsSchema>

export const DEFAULT_SHOW_DEFAULTS: ShowDefaults = {
  fadeSeconds: 1,
  musicFadeSeconds: 2,
  transition: null,
  heading: DEFAULT_HEADING_LOOK,
}
