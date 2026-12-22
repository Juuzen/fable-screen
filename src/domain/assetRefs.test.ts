import { describe, expect, it } from 'vitest'

import {
  assetsIn,
  mapEffectAssets,
  mapSceneAssets,
  mapSoundAssets,
  mapUnitAssets,
} from './assetRefs'
import { createDefaultSoundSettings, type CustomEffect } from './asset'
import { createNarrativeScene, SceneSchema } from './scene'
import { createTextOverlay, DEFAULT_FONT_ID, fontAssetRef } from './text'
import { createUnit } from './unit'

const text = createTextOverlay('t', 'Porto')
const scene = SceneSchema.parse({
  ...createNarrativeScene('s', 'Porto'),
  areaId: 'a',
  order: 0,
  updatedAt: 0,
  media: { assetId: 'picture', videoAudio: false },
  audio: { assetId: 'song', fadeInSeconds: null, fadeOutSeconds: null, crossfadeSeconds: null },
  texts: [{ ...text, style: { ...text.style, fontId: fontAssetRef('font') } }],
})
const drop = (gone: string) => (id: string) => (id === gone ? null : id)

describe('asset references', () => {
  it('lists every file of a scene', () => {
    expect(assetsIn(mapSceneAssets, scene)).toEqual(['picture', 'song', 'font'])
  })

  it('returns the same object when nothing changes', () => {
    expect(mapSceneAssets(scene, drop('other'))).toBe(scene)
    const unit = createUnit({ id: 'u', kind: 'enemy', name: 'Goblin', maxHp: 10 })
    expect(mapUnitAssets(unit, drop('other'))).toBe(unit)
    const sounds = createDefaultSoundSettings()
    expect(mapSoundAssets(sounds, drop('other'))).toBe(sounds)
  })

  it('drops a reference, falling back to the default font', () => {
    expect(mapSceneAssets(scene, drop('picture'))).toMatchObject({ media: null })
    expect(mapSceneAssets(scene, drop('font'))).toMatchObject({
      media: { assetId: 'picture' },
      texts: [{ text: 'Porto', style: { fontId: DEFAULT_FONT_ID } }],
    })
  })

  it('gives up a custom effect without its video, but not without its sound', () => {
    const effect: CustomEffect = {
      id: 'e',
      name: 'Fiamma',
      videoAssetId: 'video',
      durationMs: 1000,
      impactAt: 0.5,
      scale: 1,
      soundAssetId: 'sound',
      updatedAt: 0,
    }
    expect(mapEffectAssets(effect, drop('video'))).toBeNull()
    expect(mapEffectAssets(effect, drop('sound'))).toEqual({ ...effect, soundAssetId: null })
  })
})
