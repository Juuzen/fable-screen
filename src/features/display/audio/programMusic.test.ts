import { describe, expect, it } from 'vitest'

import {
  applyShowCommand,
  createDefaultSoundSettings,
  createEmptyBattle,
  createEmptyShow,
  createNarrativeScene,
  DEFAULT_SHOW_DEFAULTS,
  resolveLiveScene,
  type BattleState,
  type NarrativeScene,
  type ShowCommand,
} from '@/domain'
import { DEFAULT_MUSIC_TIMINGS } from '@/infra/audio/audioEngine'

import { isSilenced, programMusic } from './programMusic'

const sounds = createDefaultSoundSettings()

function live(id: string, audio: Partial<NarrativeScene['audio']> = {}) {
  const base = createNarrativeScene(id, id) as NarrativeScene
  return resolveLiveScene(
    { ...base, areaId: 'a', order: 0, updatedAt: 0, audio: { ...base.audio, ...audio } },
    DEFAULT_SHOW_DEFAULTS,
  )
}

const show = (...commands: ShowCommand[]) => commands.reduce(applyShowCommand, createEmptyShow())

function fighting(musicAssetId: string | null): BattleState {
  const battle = createEmptyBattle()
  return {
    ...battle,
    phase: 'active',
    presentation: {
      ...battle.presentation,
      audio: { ...battle.presentation.audio, musicAssetId },
    },
  }
}

describe('programMusic', () => {
  it("plays the scene's track with its fades, the defaults filling the gaps", () => {
    const scene = live('molo', { assetId: 'sea.mp3', fadeInSeconds: 4, crossfadeSeconds: 0 })
    expect(programMusic(show({ type: 'GO_LIVE', scene }), null, sounds)).toEqual({
      assetId: 'sea.mp3',
      loop: true,
      timings: { fadeIn: 4, fadeOut: DEFAULT_SHOW_DEFAULTS.fadeOutSeconds, crossfade: 0 },
    })
  })

  it('a scene without music is silence', () => {
    const scene = live('faro')
    expect(
      programMusic(show({ type: 'GO_LIVE', scene }), fighting('battle.mp3'), sounds).assetId,
    ).toBeNull()
  })

  it("plays the battle's music when the battle holds the screen, with the scene's fades", () => {
    const scene = live('molo', { assetId: 'sea.mp3', crossfadeSeconds: 6 })
    const onAir = show({ type: 'GO_LIVE', scene }, { type: 'ENTER_BATTLE' })
    expect(programMusic(onAir, fighting('battle.mp3'), sounds)).toMatchObject({
      assetId: 'battle.mp3',
      timings: { crossfade: 6 },
    })
  })

  it('without a scene ever on air, the battle screen sounds as it always did', () => {
    expect(programMusic(createEmptyShow(), fighting('battle.mp3'), sounds)).toEqual({
      assetId: 'battle.mp3',
      loop: true,
      timings: DEFAULT_MUSIC_TIMINGS,
    })
    expect(programMusic(null, null, sounds).assetId).toBeNull()
  })

  it('the blackout silences the music only when asked to', () => {
    expect(isSilenced(show({ type: 'SET_BLACKOUT', on: true }))).toBe(false)
    expect(isSilenced(show({ type: 'SET_BLACKOUT', on: true, withAudio: true }))).toBe(true)
    expect(isSilenced(show({ type: 'SET_BLACKOUT', on: false, withAudio: true }))).toBe(false)
    expect(isSilenced(null)).toBe(false)
  })
})
