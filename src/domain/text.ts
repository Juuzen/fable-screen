import { z } from 'zod'

import type { AssetId } from './asset'
import { FIELD_HEIGHT, FIELD_WIDTH } from './placement'

export const MAX_TEXT_LENGTH = 500
export const MIN_TEXT_SIZE = 8
export const MAX_TEXT_SIZE = 400
export const MAX_SCENE_TEXTS = 20
export const MIN_TEXT_AUTO_HIDE_SECONDS = 1
export const MAX_TEXT_AUTO_HIDE_SECONDS = 600

/**
 * Which font a text uses: one of the fonts shipped with the app (`builtin:cinzel`) or one the
 * GM uploaded to the library (`asset:<id>`).
 */
export const FontIdSchema = z.string().regex(/^(builtin|asset):\S+$/)
export type FontId = z.infer<typeof FontIdSchema>

export const DEFAULT_FONT_ID: FontId = 'builtin:cinzel'

export const fontAssetRef = (assetId: AssetId): FontId => `asset:${assetId}`

/** The library file behind a font, or null for a built-in one. */
export function fontAssetId(fontId: FontId): AssetId | null {
  return fontId.startsWith('asset:') ? fontId.slice('asset:'.length) : null
}

export const TEXT_ALIGNS = ['left', 'center', 'right'] as const

/** The point of the text box that sits on its position, e.g. `bottom` = bottom centre. */
export const TEXT_ANCHORS = [
  'top-left',
  'top',
  'top-right',
  'left',
  'center',
  'right',
  'bottom-left',
  'bottom',
  'bottom-right',
] as const
export type TextAnchor = (typeof TEXT_ANCHORS)[number]

/** How a text looks. */
export const TextStyleSchema = z.object({
  fontId: FontIdSchema,
  /** Size on the 1920×1080 stage. */
  sizePx: z.int().min(MIN_TEXT_SIZE).max(MAX_TEXT_SIZE),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  align: z.enum(TEXT_ALIGNS),
  /** A dark outline, readable on any picture. */
  outline: z.boolean(),
  shadow: z.boolean(),
})
export type TextStyle = z.infer<typeof TextStyleSchema>

export const DEFAULT_TEXT_STYLE: TextStyle = {
  fontId: DEFAULT_FONT_ID,
  sizePx: 72,
  color: '#ffffff',
  align: 'center',
  outline: false,
  shadow: true,
}

/** A text over a scene: a place name, a date, a line of the story. */
export const TextOverlaySchema = z.object({
  id: z.string().min(1),
  text: z.string().max(MAX_TEXT_LENGTH),
  style: TextStyleSchema,
  /** Where the anchor point sits, in stage px. */
  position: z.object({
    x: z.number().min(0).max(FIELD_WIDTH),
    y: z.number().min(0).max(FIELD_HEIGHT),
  }),
  anchor: z.enum(TEXT_ANCHORS),
  /** Shown as soon as the scene goes live. */
  autoShow: z.boolean(),
  /** Hidden again after this many seconds on screen; null = stays until the GM hides it. */
  autoHideSeconds: z
    .number()
    .min(MIN_TEXT_AUTO_HIDE_SECONDS)
    .max(MAX_TEXT_AUTO_HIDE_SECONDS)
    .nullable(),
})
export type TextOverlay = z.infer<typeof TextOverlaySchema>

/** A new text: the lower third of the stage, shown on entering the scene. */
export function createTextOverlay(id: string, text = ''): TextOverlay {
  return {
    id,
    text,
    style: { ...DEFAULT_TEXT_STYLE },
    position: { x: FIELD_WIDTH / 2, y: Math.round(FIELD_HEIGHT * 0.8) },
    anchor: 'center',
    autoShow: true,
    autoHideSeconds: null,
  }
}
