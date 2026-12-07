import type { LiveScene, ShowState } from '@/domain'

/**
 * What fills the player screen: the narrative scene on air, or the battle screen (which shows
 * the waiting screen while the battle is in preparation). The key changes exactly when the
 * picture changes, so a new key means a crossfade.
 */
export type Program =
  { kind: 'battle'; key: 'battle' } | { kind: 'scene'; key: string; scene: LiveScene }

const BATTLE: Program = { kind: 'battle', key: 'battle' }

/**
 * The battle screen also stands in while no scene ever went on air: a GM who only runs
 * battles sees the screen as it has always been.
 */
export function programOf(show: ShowState | null): Program {
  if (!show?.live || show.mode === 'battle') return BATTLE
  return { kind: 'scene', key: `scene:${show.cue}`, scene: show.live }
}

/** With reduced motion, crossfades stay short (a fade is not movement, but it is time). */
export const REDUCED_MOTION_MAX_SECONDS = 0.2

/**
 * How long the crossfade to the current program lasts: the live scene's transition, both when
 * it goes on air and when a battle takes the screen from it or gives it back.
 */
export function transitionSecondsOf(show: ShowState | null, reducedMotion: boolean): number {
  const seconds = show?.live?.transitionSeconds ?? 0
  return reducedMotion ? Math.min(seconds, REDUCED_MOTION_MAX_SECONDS) : seconds
}
