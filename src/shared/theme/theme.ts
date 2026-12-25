import { z } from 'zod'

/** How corners, frames and names are drawn (see src/styles/styles.css). */
export const STYLES = ['classic', 'high', 'techno', 'natural', 'steampunk'] as const
export type Style = (typeof STYLES)[number]

/** Smooth, or drawn on a grid of squares (see src/styles/finish.css): for every style. */
export const FINISHES = ['soft', 'pixel'] as const

/** The colours of the game windows and, toned down, of the console (see src/styles/palettes.css). */
export const PALETTES = ['blue', 'violet', 'teal', 'burgundy', 'brass', 'graphite'] as const
export type Palette = (typeof PALETTES)[number]

/** The console's background; `system` follows the computer. The players' screen is always dark. */
export const MODES = ['dark', 'light', 'system'] as const
export type Mode = (typeof MODES)[number]

export const DEFAULT_THEME = {
  style: 'classic',
  finish: 'soft',
  palette: 'blue',
  mode: 'dark',
} as const satisfies Theme

/** How the app looks. A value this version does not know falls back to the default. */
export const ThemeSchema = z.object({
  style: z.enum(STYLES).catch('classic'),
  finish: z.enum(FINISHES).catch('soft'),
  palette: z.enum(PALETTES).catch('blue'),
  mode: z.enum(MODES).catch('dark'),
})
export type Theme = z.infer<typeof ThemeSchema>

/** The palette each style is drawn for. */
const STYLE_PALETTE: Record<Style, Palette> = {
  classic: 'blue',
  high: 'violet',
  techno: 'graphite',
  natural: 'teal',
  steampunk: 'brass',
}

/** The palette after a change of style: the new style's, unless the GM had chosen their own. */
export const paletteWith = (theme: Theme, style: Style): Palette =>
  theme.palette === STYLE_PALETTE[theme.style] ? STYLE_PALETTE[style] : theme.palette
