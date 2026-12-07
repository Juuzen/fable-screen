import { useEffect } from 'react'

import { library } from '@/app/library/library'
import { soundCues, type BattleEvent, type BattleState, type ShowState } from '@/domain'
import { createAudioEngine, type AudioEngine } from '@/infra/audio/audioEngine'

import { BLACKOUT_FADE_SECONDS } from '../program/ProgramScreen'
import { useLibraryFeed } from '../state/libraryFeed'
import { isSilenced, programMusic } from './programMusic'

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
 * The sound of what is on air: volumes and mute (the battle's audio settings) at once, the
 * music of the program (see programMusic) with its fades, and the blackout taking the music
 * with it when the GM asked so. Scene videos with sound join through VideoSoundContext.
 */
export function useProgramAudio(battle: BattleState | null, show: ShowState | null = null) {
  const audio = battle?.presentation.audio
  const sounds = useLibraryFeed((s) => s.sounds)
  const { assetId: track, loop, timings } = programMusic(show, battle, sounds)
  const { fadeIn, fadeOut, crossfade } = timings
  const silenced = isSilenced(show)
  const music = audio?.musicVolume
  const sfx = audio?.sfxVolume
  const muted = audio?.muted

  useEffect(() => {
    if (music === undefined || sfx === undefined || muted === undefined) return
    displayAudio()?.setLevels({ music, sfx, muted })
  }, [music, sfx, muted])

  useEffect(() => {
    displayAudio()?.playMusic(track, { loop, fadeIn, fadeOut, crossfade })
  }, [track, loop, fadeIn, fadeOut, crossfade])

  useEffect(() => {
    displayAudio()?.setSilenced(silenced, BLACKOUT_FADE_SECONDS)
  }, [silenced])
}
