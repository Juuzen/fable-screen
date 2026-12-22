import { describe, expect, it } from 'vitest'

import { DEFAULT_TRACK_INFO } from './asset'
import {
  addAmbient,
  enterPlan,
  freeOffset,
  isFinished,
  MAX_AMBIENT,
  resolveAudio,
  resolveIntro,
  resolveTrack,
  SILENCE,
  SILENT_PLAN,
  startMusic,
  updatePlan,
  type AmbientTrack,
  type AudioPlan,
  type LiveAudio,
  type Track,
} from './audio'
import { createDefaultAudio, createEmptyBattle } from './battle'
import { applyCommand } from './commands'
import { applyShowCommand, createEmptyShow, type LiveScene } from './show'

const env = { random: () => 0.5, now: () => 1000 }
const source = { durationMs: 60_000, track: DEFAULT_TRACK_INFO }

const music = (assetId: string, linkId: string | null = assetId, volume = 100): Track => ({
  ...resolveTrack(assetId, source, 2),
  linkId,
  volume,
})
const sound = (assetId: string, linkId: string | null, volume = 100): AmbientTrack => ({
  ...music(assetId, linkId, volume),
  pauses: null,
})
const plan = (patch: Partial<AudioPlan> = {}): AudioPlan => ({ ...SILENT_PLAN, ...patch })
const withDefault = (track: Track, patch: Partial<AudioPlan> = {}) =>
  plan({ music: [track], defaultMusicId: track.linkId, ...patch })
const enter = (from: LiveAudio, to: AudioPlan, cue = '2', restartMusic = false) =>
  enterPlan(from, to, cue, env, { restartMusic })

describe('the three levels of a track', () => {
  it('puts together app defaults, library and link', () => {
    const wind = { durationMs: null, track: { ...DEFAULT_TRACK_INFO, volume: 60, loopStart: 3 } }
    const link = { id: 'l', assetId: 'wind', settings: { volume: 20 }, pauses: null }
    const missing = { ...link, id: 'm', assetId: 'gone' }
    const { ambient } = resolveAudio(
      { music: [], defaultMusicId: null, ambient: [link, missing] },
      new Map([['wind', wind]]),
      7,
    )
    expect(ambient).toEqual([
      {
        linkId: 'l',
        assetId: 'wind',
        volume: 20,
        loop: true,
        loopStart: 3,
        loopEnd: null,
        fadeSeconds: 7,
        durationSeconds: null,
        pauses: null,
      },
    ])
  })
})

describe('changing scene', () => {
  it('the default of both scenes goes on, with the volume of the new one', () => {
    const first = enter(SILENCE, withDefault(music('sea', 'a', 100)))
    const second = enter(first, withDefault(music('sea', 'b', 40)))
    expect(second.music).toMatchObject({ run: 1, linkId: 'b', volume: 40 })
  })

  it('anything else gives way to the default of the new scene, or to silence', () => {
    const sea = enter(SILENCE, withDefault(music('sea')))
    expect(enter(sea, withDefault(music('wood'))).music).toMatchObject({ assetId: 'wood', run: 2 })
    expect(enter(sea, SILENT_PLAN).music).toBeNull()
    // Picked by hand: not in common, even if it is the default of the new scene.
    const picked = startMusic(sea, music('wood'), false, env)
    expect(enter(picked, withDefault(music('wood'))).music?.run).toBe(3)
    // Stopped by the GM: it starts again.
    const stopped = startMusic(sea, null, false, env)
    expect(enter(stopped, withDefault(music('sea'))).music?.run).toBe(2)
  })

  it('a track that has played to its end is not playing', () => {
    const once = { ...music('sea'), loop: false }
    const first = enterPlan(SILENCE, withDefault(once), '1', { ...env, now: () => 0 })
    expect(isFinished(first.music!, 59_000)).toBe(false)
    const later = { ...env, now: () => 61_000 }
    expect(enterPlan(first, withDefault(once), '2', later).music?.run).toBe(2)
  })

  it('coming back from an encounter restarts the music, not the ambient sounds in common', () => {
    const scene = withDefault(music('sea'), { ambient: [sound('rain', 'r')] })
    const battle = withDefault(music('sea'), { ambient: [sound('rain', 'x')] })
    const inBattle = enter(enter(SILENCE, scene, '1'), battle, '2')
    const back = enter(inBattle, scene, '3', true)
    expect(back.music?.run).toBe(2)
    expect(back.ambient).toMatchObject([{ id: '1:r', linkId: 'r' }])
  })

  it('counts the copies of an ambient sound', () => {
    const three = plan({ ambient: [sound('rain', 'a'), sound('rain', 'b'), sound('wind', 'c')] })
    const one = plan({ ambient: [sound('rain', 'z', 30)] })
    const first = enter(SILENCE, three, '1')
    const second = enter(first, one, '2')
    expect(second.ambient).toMatchObject([{ id: '1:a', linkId: 'z', volume: 30 }])
    expect(enter(second, three, '3').ambient.map((a) => a.id)).toEqual(['1:a', '3:b', '3:c'])
  })

  it('what the GM added live stops', () => {
    const extra = addAmbient(SILENCE, 'live', sound('rain', null), env)
    const next = enter(extra, plan({ ambient: [sound('rain', 'a')] }))
    expect(next.ambient.map((a) => a.id)).toEqual(['2:a'])
  })
})

describe('the intro of an encounter', () => {
  const intro = { assetId: 'horn', volume: 100, fadeSeconds: 2, durationSeconds: 8 }

  it('is dropped without a file or a known length', () => {
    const link = { assetId: 'horn', volume: 80, fadeSeconds: null }
    expect(resolveIntro(link, { ...source, durationMs: 8000 }, 3)).toEqual({
      ...intro,
      volume: 80,
      fadeSeconds: 3,
    })
    expect(resolveIntro(link, { ...source, durationMs: null }, 3)).toBeNull()
    expect(resolveIntro(link, undefined, 3)).toBeNull()
  })

  it('comes first, even when the music is the same as before', () => {
    const scene = enter(SILENCE, withDefault(music('sea')))
    const battle = enterPlan(scene, withDefault(music('sea')), '2', env, { intro })
    expect(battle.intro).toMatchObject({ assetId: 'horn', run: 2, startedAt: 1000 })
    expect(battle.music).toMatchObject({ assetId: 'sea', run: 3, startedAt: 9000 })
    // Picked meanwhile: it takes the place of the music that was waiting.
    const picked = startMusic(battle, music('war', null), false, env)
    expect(picked).toMatchObject({ intro: { run: 2 }, music: { assetId: 'war', startedAt: 9000 } })
    // The scene comes back: no intro.
    expect(enter(picked, withDefault(music('sea')), '3', true).intro).toBeNull()
  })
})

describe('copies of an ambient sound', () => {
  it('start apart from each other', () => {
    expect(freeOffset([], () => 0.9)).toBe(0)
    for (const r of [0, 0.5, 0.999]) {
      const offsets = [0]
      for (let i = 0; i < 3; i++) offsets.push(freeOffset(offsets, () => r))
      const sorted = [...offsets].sort((a, b) => a - b)
      const gaps = sorted.map((o, i) => (sorted[i + 1] ?? 1) - o)
      expect(Math.min(...gaps)).toBeGreaterThan(0.05)
    }
  })

  it('stop at the limit', () => {
    let audio = SILENCE
    for (let i = 0; i < MAX_AMBIENT + 3; i++) {
      audio = addAmbient(audio, `${i}`, sound('rain', null), env)
    }
    expect(audio.ambient).toHaveLength(MAX_AMBIENT)
  })
})

describe('editing the scene on air', () => {
  const before = withDefault(music('sea'), { ambient: [sound('rain', 'r'), sound('wind', 'w')] })
  const live = enter(SILENCE, before, '1')
  const update = (from: LiveAudio, after: AudioPlan) => updatePlan(from, before, after, '1', env)

  it('changes nothing when the sound did not change, and keeps live changes', () => {
    expect(update(live, before)).toBe(live)
    const quieter = { ...live, music: { ...live.music!, volume: 10 } }
    expect(update(quieter, { ...before, ambient: [before.ambient[0]!] }).music?.volume).toBe(10)
  })

  it('follows volumes, new sounds and removed ones', () => {
    const after = withDefault(music('sea', 'sea', 50), {
      ambient: [sound('rain', 'r', 20), sound('crows', 'c')],
    })
    const next = update(live, after)
    expect(next.music).toMatchObject({ run: 1, volume: 50 })
    expect(next.ambient).toMatchObject([
      { id: '1:r', volume: 20 },
      { id: '1:c', assetId: 'crows' },
    ])
  })

  it('a new default takes over from the old one, not from a pick of the GM', () => {
    const after = { ...before, music: [music('sea'), music('wood')], defaultMusicId: 'wood' }
    expect(update(live, after).music?.assetId).toBe('wood')
    const picked = startMusic(live, music('crypt', null), false, env)
    expect(update(picked, after).music?.assetId).toBe('crypt')
  })
})

describe('live sound commands', () => {
  const scene: LiveScene = {
    sceneId: 'molo',
    name: 'Il molo',
    media: null,
    heading: null,
    texts: [],
    fadeSeconds: 1,
    effects: [],
    audio: withDefault(music('sea')),
  }

  it('change what plays, not the scene', () => {
    const onAir = applyShowCommand(createEmptyShow(), { type: 'GO_LIVE', scene }, env)
    const other = applyShowCommand(onAir, { type: 'PLAY_MUSIC', track: music('wood', null) }, env)
    expect(other.audio.music).toMatchObject({ assetId: 'wood', byDefault: false })
    expect(other.live).toBe(onAir.live)
    const rain = { type: 'ADD_AMBIENT', id: 'x', track: sound('rain', null) } as const
    const wet = applyShowCommand(other, rain, env)
    const quiet = applyShowCommand(
      wet,
      { type: 'SET_AMBIENT', id: 'x', changes: { volume: 5 } },
      env,
    )
    expect(quiet.audio.ambient).toMatchObject([{ id: 'x', volume: 5 }])
    expect(applyShowCommand(quiet, { type: 'STOP_AMBIENT', id: 'x' }, env).audio.ambient).toEqual(
      [],
    )
    // Editing a scene behind a battle does not touch the battle's sound.
    const battle = applyShowCommand(onAir, { type: 'ENTER_BATTLE' }, env)
    const edited = { ...scene, audio: withDefault(music('wood')) }
    expect(applyShowCommand(battle, { type: 'REFRESH_LIVE', scene: edited }, env).audio).toBe(
      battle.audio,
    )
  })
})

describe('the mixer', () => {
  it('clamps the four volumes, and keeps them from one encounter to the next', () => {
    const changes = { masterVolume: 140, ambientVolume: -3, musicVolume: 30, muted: true }
    const set = applyCommand(createEmptyBattle(), {
      type: 'SET_PRESENTATION',
      changes: { audio: changes },
    })
    const levels = { masterVolume: 100, ambientVolume: 0, musicVolume: 30, muted: true }
    expect(set.ok && set.state.presentation.audio).toEqual({ ...createDefaultAudio(), ...levels })
    const loaded =
      set.ok &&
      applyCommand(set.state, {
        type: 'LOAD_ENCOUNTER',
        name: 'Porto',
        backgroundAssetId: null,
        audio: withDefault(music('war')),
        fadeSeconds: null,
        combatants: [],
      })
    expect(loaded && loaded.ok && loaded.state).toMatchObject({
      audio: { defaultMusicId: 'war' },
      presentation: { audio: levels },
    })
    const ended = loaded && loaded.ok && applyCommand(loaded.state, { type: 'END_ENCOUNTER' })
    expect(ended && ended.ok && ended.state.audio).toEqual(SILENT_PLAN)
  })
})
