import { z } from 'zod'

/** The colours of the game windows and, toned down, of the console (see src/styles/palettes.css). */
export const PALETTES = ['blue', 'violet', 'teal', 'burgundy', 'brass', 'graphite'] as const
export type Palette = (typeof PALETTES)[number]

/** The console's background; `system` follows the computer. The players' screen is always dark. */
export const MODES = ['dark', 'light', 'system'] as const
export type Mode = (typeof MODES)[number]

export const DEFAULT_THEME = { palette: 'blue', mode: 'dark' } as const satisfies Theme

/** How the app looks. A value this version does not know falls back to the default. */
export const ThemeSchema = z.object({
  palette: z.enum(PALETTES).catch('blue'),
  mode: z.enum(MODES).catch('dark'),
})
export type Theme = z.infer<typeof ThemeSchema>
