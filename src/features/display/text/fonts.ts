import { DEFAULT_FONT_ID, type FontId } from '@/domain'

/** A font shipped with the app (bundled by @fontsource, OFL licensed, or in src/fonts). */
export type BuiltinFont = {
  id: FontId
  /** As the GM reads it in the pickers. */
  name: string
  /** CSS font-family, with fallbacks while the file loads. */
  family: string
  weight: number
}

const SERIF = "Georgia, 'Times New Roman', serif"
const NARROW = "'Arial Narrow', system-ui, sans-serif"

/** The curated set: each one is imported (latin subset) in main.tsx. */
export const BUILTIN_FONTS: readonly BuiltinFont[] = [
  { id: 'builtin:cinzel', name: 'Cinzel', family: `'Cinzel', ${SERIF}`, weight: 700 },
  {
    id: 'builtin:cormorant',
    name: 'Cormorant Garamond',
    family: `'Cormorant Garamond', ${SERIF}`,
    weight: 600,
  },
  {
    id: 'builtin:im-fell',
    name: 'IM Fell English',
    family: `'IM Fell English', ${SERIF}`,
    weight: 400,
  },
  {
    id: 'builtin:uncial',
    name: 'Uncial Antiqua',
    family: `'Uncial Antiqua', ${SERIF}`,
    weight: 400,
  },
  {
    id: 'builtin:medievalsharp',
    name: 'MedievalSharp',
    family: `'MedievalSharp', ${SERIF}`,
    weight: 400,
  },
  {
    id: 'builtin:credit-valley',
    name: 'Credit Valley',
    family: `'Credit Valley', ${SERIF}`,
    weight: 700,
  },
  { id: 'builtin:antonio', name: 'Antonio', family: `'Antonio', ${NARROW}`, weight: 700 },
  {
    id: 'builtin:pt-sans-narrow',
    name: 'PT Sans Narrow',
    family: `'PT Sans Narrow', ${NARROW}`,
    weight: 700,
  },
  {
    id: 'builtin:inter',
    name: 'Inter',
    family: "'Inter Variable', system-ui, sans-serif",
    weight: 600,
  },
]

const DEFAULT_FONT = BUILTIN_FONTS.find((f) => f.id === DEFAULT_FONT_ID) ?? BUILTIN_FONTS[0]!

/** A built-in font by id; the default one for an id the app does not know. */
export function builtinFont(fontId: FontId): BuiltinFont {
  return BUILTIN_FONTS.find((f) => f.id === fontId) ?? DEFAULT_FONT
}

/** The CSS family an uploaded font is registered under (see fontRegistry). */
export const assetFontFamily = (assetId: string) => `fs-font-${assetId}`
