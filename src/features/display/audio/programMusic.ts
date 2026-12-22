import { musicFor, type BattleState, type ShowState, type SoundSettings } from '@/domain'
import { DEFAULT_MUSIC_FADE_SECONDS } from '@/infra/audio/audioEngine'

import { programOf } from '../program/program'

export type ProgramMusic = {
  /** The track to play; null for silence. */
  assetId: string | null
  loop: boolean
  /** The track's one fade (see AudioEngine.playMusic). */
  fade: number
}

/**
 * The music of what is on air. A narrative scene plays its own track (none: the music fades
 * out); the battle screen plays the battle's (see musicFor). Nothing on air is silence.
 */
export function programMusic(
  show: ShowState | null,
  battle: BattleState | null,
  sounds: SoundSettings,
): ProgramMusic {
  const program = programOf(show)
  if (program.kind === 'scene') {
    const { assetId, fadeSeconds } = program.scene.audio
    return { assetId, loop: true, fade: fadeSeconds }
  }
  const cue = program.kind === 'battle' && battle ? musicFor(battle, sounds) : null
  return {
    assetId: cue?.assetId ?? null,
    loop: cue?.loop ?? true,
    fade: DEFAULT_MUSIC_FADE_SECONDS,
  }
}

/** The blackout takes the music with it only when the GM asked for it. */
export const isSilenced = (show: ShowState | null) =>
  (show?.blackout.on ?? false) && (show?.blackout.withAudio ?? false)
