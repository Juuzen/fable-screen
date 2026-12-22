import { z } from 'zod'

import { FIELD_HEIGHT, FIELD_WIDTH } from './placement'
import {
  DEFAULT_FONT_ID,
  FontIdSchema,
  MAX_TEXT_AUTO_HIDE_SECONDS,
  MAX_TEXT_LENGTH,
  MAX_TEXT_SIZE,
  MIN_TEXT_AUTO_HIDE_SECONDS,
  MIN_TEXT_SIZE,
  TEXT_ANCHORS,
  type TextAnchor,
} from './text'

/** Where the heading's visibility sits among the texts' (see ShowState.textVisibility). */
export const HEADING_ID = 'heading'
/** Distance of the nine ready-made spots from the edges of the stage. */
export const HEADING_MARGIN = 96
export const MAX_HEADING_FADE_SECONDS = 10
export const MAX_HEADING_DELAY_SECONDS = 60

/** One of nine spots (`position` null), or anywhere: then the anchor sits on `position`. */
export const HeadingPlaceSchema = z.object({
  anchor: z.enum(TEXT_ANCHORS),
  position: z
    .object({
      x: z.number().min(0).max(FIELD_WIDTH),
      y: z.number().min(0).max(FIELD_HEIGHT),
    })
    .nullable(),
})
export type HeadingPlace = z.infer<typeof HeadingPlaceSchema>

const look = {
  place: HeadingPlaceSchema,
  fontId: FontIdSchema,
  /** Size of the title on the 1920×1080 stage; the subtitle follows it. */
  sizePx: z.int().min(MIN_TEXT_SIZE).max(MAX_TEXT_SIZE),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  /** The heading appears and goes away over this time. */
  fadeSeconds: z.number().min(0).max(MAX_HEADING_FADE_SECONDS),
}

/** How headings look unless their scene says otherwise. */
export const HeadingLookSchema = z.object(look)
export type HeadingLook = z.infer<typeof HeadingLookSchema>

export const DEFAULT_HEADING_LOOK: HeadingLook = {
  place: { anchor: 'bottom-left', position: null },
  fontId: DEFAULT_FONT_ID,
  sizePx: 96,
  color: '#ffffff',
  fadeSeconds: 1,
}

/** timed: goes away by itself. fixed: stays with the scene. manual: the GM shows and hides it. */
export const HEADING_STAYS = ['timed', 'fixed', 'manual'] as const
export type HeadingStay = (typeof HEADING_STAYS)[number]

const words = {
  title: z.string().max(MAX_TEXT_LENGTH),
  subtitle: z.string().max(MAX_TEXT_LENGTH),
  /** Seconds between the start of the scene and the heading. Not used when manual. */
  delaySeconds: z.number().min(0).max(MAX_HEADING_DELAY_SECONDS),
  stay: z.enum(HEADING_STAYS),
  /** How long a timed heading stays, once it has fully appeared. */
  staySeconds: z.number().min(MIN_TEXT_AUTO_HIDE_SECONDS).max(MAX_TEXT_AUTO_HIDE_SECONDS),
}

/** Title and subtitle of a scene, one block. In its look, null = as the default. */
export const HeadingSchema = z.object({
  ...words,
  place: look.place.nullable(),
  fontId: look.fontId.nullable(),
  sizePx: look.sizePx.nullable(),
  color: look.color.nullable(),
  fadeSeconds: look.fadeSeconds.nullable(),
})
export type Heading = z.infer<typeof HeadingSchema>

export const EMPTY_HEADING: Heading = {
  title: '',
  subtitle: '',
  delaySeconds: 0,
  stay: 'timed',
  staySeconds: 5,
  place: null,
  fontId: null,
  sizePx: null,
  color: null,
  fadeSeconds: null,
}

/** A heading ready for the screen: its look resolved against the defaults. */
export const LiveHeadingSchema = z.object({ ...words, ...look })
export type LiveHeading = z.infer<typeof LiveHeadingSchema>

/** null when there is nothing to read. */
export function resolveHeading(heading: Heading, defaults: HeadingLook): LiveHeading | null {
  if (!heading.title.trim() && !heading.subtitle.trim()) return null
  return {
    ...heading,
    place: heading.place ?? defaults.place,
    fontId: heading.fontId ?? defaults.fontId,
    sizePx: heading.sizePx ?? defaults.sizePx,
    color: heading.color ?? defaults.color,
    fadeSeconds: heading.fadeSeconds ?? defaults.fadeSeconds,
    delaySeconds: heading.stay === 'manual' ? 0 : heading.delaySeconds,
  }
}

/** The stage point the heading's anchor sits on. */
export function headingPosition({ anchor, position }: HeadingPlace): { x: number; y: number } {
  return position ?? anchorSpot(anchor)
}

function anchorSpot(anchor: TextAnchor): { x: number; y: number } {
  return {
    x: anchor.endsWith('left')
      ? HEADING_MARGIN
      : anchor.endsWith('right')
        ? FIELD_WIDTH - HEADING_MARGIN
        : FIELD_WIDTH / 2,
    y: anchor.startsWith('top')
      ? HEADING_MARGIN
      : anchor.startsWith('bottom')
        ? FIELD_HEIGHT - HEADING_MARGIN
        : FIELD_HEIGHT / 2,
  }
}
