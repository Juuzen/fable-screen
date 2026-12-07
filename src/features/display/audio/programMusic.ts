import { musicFor, type BattleState, type ShowState, type SoundSettings } from '@/domain'
import { DEFAULT_MUSIC_TIMINGS, type MusicTimings } from '@/infra/audio/audioEngine'

import { programOf } from '../program/program'

export type ProgramMusic = {
  /** The track to play; null for silence. */
  assetId: string | null
  loop: boolean
  timings: MusicTimings
}

/**
 * The music of what is on air. A narrative scene plays its own track (none: the music fades
 * out); the battle screen plays the battle's (see musicFor). The fades are those of the scene
 * on air, also when a battle takes the screen from it or gives it back; without a scene, the
 * fades of the battle screen as they have always been.
 */
export function programMusic(
  show: ShowState | null,
  battle: BattleState | null,
  sounds: SoundSettings,
): ProgramMusic {
  const live = show?.live
  const timings = live
    ? {
        fadeIn: live.audio.fadeInSeconds,
        fadeOut: live.audio.fadeOutSeconds,
        crossfade: live.audio.crossfadeSeconds,
      }
    : DEFAULT_MUSIC_TIMINGS
  const program = programOf(show)
  if (program.kind === 'scene') {
    return { assetId: program.scene.audio.assetId, loop: true, timings }
  }
  const cue = battle ? musicFor(battle, sounds) : null
  return { assetId: cue?.assetId ?? null, loop: cue?.loop ?? true, timings }
}

/** The blackout takes the music with it only when the GM asked for it. */
export const isSilenced = (show: ShowState | null) =>
  (show?.blackout.on ?? false) && (show?.blackout.withAudio ?? false)
