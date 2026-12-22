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
import { DEFAULT_MUSIC_FADE_SECONDS } from '@/infra/audio/audioEngine'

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
  it("plays the scene's track with its own fade, or the default one", () => {
    const own = live('molo', { assetId: 'sea.mp3', fadeSeconds: 4 })
    expect(programMusic(show({ type: 'GO_LIVE', scene: own }), null, sounds)).toEqual({
      assetId: 'sea.mp3',
      loop: true,
      fade: 4,
    })
    const plain = live('faro', { assetId: 'sea.mp3' })
    expect(programMusic(show({ type: 'GO_LIVE', scene: plain }), null, sounds).fade).toBe(
      DEFAULT_SHOW_DEFAULTS.musicFadeSeconds,
    )
  })

  it('a scene without music is silence', () => {
    const scene = live('faro')
    expect(
      programMusic(show({ type: 'GO_LIVE', scene }), fighting('battle.mp3'), sounds).assetId,
    ).toBeNull()
  })

  it("plays the battle's music when the battle holds the screen", () => {
    const scene = live('molo', { assetId: 'sea.mp3', fadeSeconds: 6 })
    const onAir = show({ type: 'GO_LIVE', scene }, { type: 'ENTER_BATTLE' })
    expect(programMusic(onAir, fighting('battle.mp3'), sounds)).toEqual({
      assetId: 'battle.mp3',
      loop: true,
      fade: DEFAULT_MUSIC_FADE_SECONDS,
    })
  })

  it('nothing on air is silence', () => {
    expect(programMusic(createEmptyShow(), null, sounds).assetId).toBeNull()
    expect(programMusic(null, null, sounds).assetId).toBeNull()
  })

  it('the blackout silences the music only when asked to', () => {
    expect(isSilenced(show({ type: 'SET_BLACKOUT', on: true }))).toBe(false)
    expect(isSilenced(show({ type: 'SET_BLACKOUT', on: true, withAudio: true }))).toBe(true)
    expect(isSilenced(show({ type: 'SET_BLACKOUT', on: false, withAudio: true }))).toBe(false)
    expect(isSilenced(null)).toBe(false)
  })
})
