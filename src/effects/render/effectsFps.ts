import { createContext } from 'react'

/** The frame rate the effects are drawn at. */
export const FULL_FPS = 30
/**
 * How often looping effects are redrawn. The player screen asks for the full rate; the many
 * previews of the Master share its thread, so they make do with less.
 */
export const EffectsFpsContext = createContext(10)
