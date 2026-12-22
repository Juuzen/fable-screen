import { useEffect } from 'react'

import { library } from '@/app/library/library'
import {
  defaultTrack,
  soundCues,
  type BattleEvent,
  type BattleState,
  type EffectRef,
  type ShowState,
} from '@/domain'
import { createAudioEngine, type AudioEngine } from '@/infra/audio/audioEngine'

import { BLACKOUT_FADE_SECONDS } from '../program/ProgramScreen'
import { effectOf, hasOwnSounds } from '../effects/effectOf'
import { useLibraryFeed } from '../state/libraryFeed'
import { isSilenced } from './silence'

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
  const own = (ref: EffectRef) => hasOwnSounds(effectOf(ref, customEffects))
  for (const id of soundCues(events, sounds, own)) audio.playSfx(id)
}

/**
 * The background sound of the player screen, exactly as the Master says: volumes and mute at
 * once, the music and the ambient sounds with their fades, and the blackout taking them with
 * it when the GM asked so. Scene videos with sound join through VideoSoundContext.
 */
export function useProgramAudio(battle: BattleState | null, show: ShowState | null = null) {
  const levels = battle?.presentation.audio
  const audio = show?.audio
  const silenced = isSilenced(show)

  useEffect(() => {
    if (!levels) return
    displayAudio()?.setLevels({
      master: levels.masterVolume,
      music: levels.musicVolume,
      ambient: levels.ambientVolume,
      sfx: levels.sfxVolume,
      muted: levels.muted,
    })
  }, [levels])

  // Every update of the Master brings new objects: telling the engine again what already
  // plays changes nothing.
  useEffect(() => {
    if (!audio) return
    displayAudio()?.setIntro(audio.intro)
    displayAudio()?.setMusic(audio.music)
    displayAudio()?.setAmbient(audio.ambient)
  }, [audio])

  // While the GM prepares a battle its first tracks are decoded, to start with it.
  const ahead =
    battle?.phase === 'preparation'
      ? [battle.intro?.assetId, defaultTrack(battle.audio)?.assetId]
          .filter((id) => id != null)
          .join()
      : ''
  useEffect(() => {
    displayAudio()?.preload(ahead ? ahead.split(',') : [])
  }, [ahead])

  useEffect(() => {
    displayAudio()?.setSilenced(silenced, BLACKOUT_FADE_SECONDS)
  }, [silenced])
}
