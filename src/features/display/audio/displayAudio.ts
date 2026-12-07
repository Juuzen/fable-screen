import { useEffect } from 'react'

import { library } from '@/app/library/library'
import { musicFor, soundCues, type BattleEvent, type BattleState, type ShowState } from '@/domain'
import { createAudioEngine, type AudioEngine } from '@/infra/audio/audioEngine'

import { programOf } from '../program/program'
import { useLibraryFeed } from '../state/libraryFeed'

let engine: AudioEngine | null | undefined

/** The Display's single audio engine; null where Web Audio is missing (e.g. tests). */
export function displayAudio(): AudioEngine | null {
  if (engine === undefined) {
    engine =
      typeof AudioContext === 'undefined'
        ? null
        : createAudioEngine({ readBlob: (id) => library.getAssetBlob(id) })
  }
  return engine
}

/** Plays the sounds of an update that just landed (see soundCues). */
export function playUpdateSounds(events: BattleEvent[]) {
  const audio = displayAudio()
  if (!audio) return
  const { sounds, customEffects } = useLibraryFeed.getState()
  for (const id of soundCues(events, sounds, customEffects)) audio.playSfx(id)
}

/**
 * Follows the battle's audio settings: volumes and mute at once, and the track (see musicFor):
 * the battle's while it is on, then the victory or defeat music. In preparation, with the
 * Master closed, or while a narrative scene holds the screen, the music fades out (scene music
 * comes with phase 14).
 */
export function useDisplayMusic(battle: BattleState | null, show: ShowState | null = null) {
  const audio = battle?.presentation.audio
  const sounds = useLibraryFeed((s) => s.sounds)
  const onScreen = programOf(show).kind === 'battle'
  const cue = battle && onScreen ? musicFor(battle, sounds) : null
  const track = cue?.assetId ?? null
  const loop = cue?.loop ?? true
  const music = audio?.musicVolume
  const sfx = audio?.sfxVolume
  const muted = audio?.muted

  useEffect(() => {
    if (music === undefined || sfx === undefined || muted === undefined) return
    displayAudio()?.setLevels({ music, sfx, muted })
  }, [music, sfx, muted])

  useEffect(() => {
    displayAudio()?.playMusic(track, { loop })
  }, [track, loop])
}
