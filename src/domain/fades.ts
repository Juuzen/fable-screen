import { z } from 'zod'

/** Longest crossfade between two pictures on the player screen. */
export const MAX_PICTURE_FADE_SECONDS = 10
/** Longest fade of the music. */
export const MAX_FADE_SECONDS = 30

export const PictureFadeSchema = z.number().min(0).max(MAX_PICTURE_FADE_SECONDS)
export const FadeSecondsSchema = z.number().min(0).max(MAX_FADE_SECONDS)
