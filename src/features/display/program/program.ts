import type { LiveScene, ShowState } from '@/domain'

/**
 * What fills the player screen: the scene on air, the battle, or black when there is neither.
 * The key changes exactly when the picture changes, so a new key means a crossfade.
 */
export type Program =
  | { kind: 'black'; key: string }
  | { kind: 'battle'; key: string }
  | { kind: 'scene'; key: string; scene: LiveScene }

export function programOf(show: ShowState | null): Program {
  if (show?.mode === 'battle') return { kind: 'battle', key: `battle:${show.cue}` }
  if (!show?.live) return { kind: 'black', key: `black:${show?.cue ?? 0}` }
  return { kind: 'scene', key: `scene:${show.cue}`, scene: show.live }
}

/** With reduced motion, crossfades stay short (a fade is not movement, but it is time). */
export const REDUCED_MOTION_MAX_SECONDS = 0.2

/** How long the crossfade to the current program lasts: the fade of what came in. */
export function fadeSecondsOf(show: ShowState | null, reducedMotion: boolean): number {
  const seconds = show?.fadeSeconds ?? 0
  return reducedMotion ? Math.min(seconds, REDUCED_MOTION_MAX_SECONDS) : seconds
}
