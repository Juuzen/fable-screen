import { describe, expect, it } from 'vitest'

import {
  AmbientRefSchema,
  ambientRef,
  SceneEffectsSchema,
  setEffect,
  updateEffects,
  type SceneEffect,
} from './ambience'
import { mapSceneAssets } from './assetRefs'
import { createNarrativeScene, SceneSchema, type NarrativeScene } from './scene'
import { applyShowCommand, createEmptyShow, resolveLiveScene } from './show'
import { DEFAULT_SHOW_DEFAULTS } from './showDefaults'

const rain: SceneEffect = { effect: 'fx:rain', opacity: 100 }
const fog: SceneEffect = { effect: 'fx:fog', opacity: 60 }

const scene = (effects: SceneEffect[], fadeSeconds = 3) =>
  SceneSchema.parse({
    ...createNarrativeScene('s', 'Scena'),
    areaId: null,
    order: 0,
    updatedAt: 0,
    effects,
    fadeSeconds,
  }) as NarrativeScene
const live = (effects: SceneEffect[]) => resolveLiveScene(scene(effects), DEFAULT_SHOW_DEFAULTS)

describe('ambient effects', () => {
  it('are one of the app or a video, each on at most once', () => {
    expect(AmbientRefSchema.safeParse(ambientRef('snow')).success).toBe(true)
    expect(AmbientRefSchema.safeParse('asset:abc').success).toBe(true)
    expect(AmbientRefSchema.safeParse('fx:confetti').success).toBe(false)
    expect(SceneEffectsSchema.safeParse([rain, { ...rain, opacity: 5 }]).success).toBe(false)
  })

  it('go on, change and go off', () => {
    expect(setEffect([rain], 'fx:fog', 60)).toEqual([rain, fog])
    expect(setEffect([rain, fog], 'fx:rain', 10)).toEqual([{ ...rain, opacity: 10 }, fog])
    expect(setEffect([rain, fog], 'fx:rain', null)).toEqual([fog])
  })

  it('an edit of the scene changes only what it touched', () => {
    const byHand: SceneEffect = { effect: 'fx:dust', opacity: 30 }
    expect(updateEffects([rain, byHand], [rain], [rain, fog])).toEqual([rain, byHand, fog])
    expect(updateEffects([rain, byHand], [rain], [])).toEqual([byHand])
  })

  it('lose a video deleted from the library', () => {
    const video: SceneEffect = { effect: 'asset:smoke', opacity: 50 }
    const cleared = mapSceneAssets(scene([rain, video]), () => null)
    expect(cleared.effects).toEqual([rain])
  })
})

describe('effects on air', () => {
  it('come with the scene and its fade; by hand they take two seconds', () => {
    const wet = applyShowCommand(createEmptyShow(), { type: 'GO_LIVE', scene: live([rain]) })
    expect(wet).toMatchObject({ effects: [rain], effectsFadeSeconds: 3 })
    const foggy = applyShowCommand(wet, { type: 'SET_EFFECT', effect: 'fx:fog', opacity: 60 })
    expect(foggy).toMatchObject({ effects: [rain, fog], effectsFadeSeconds: 2 })
    // Put on by hand, it does not follow into the next scene.
    const next = applyShowCommand(foggy, { type: 'GO_LIVE', scene: live([rain]) })
    expect(next.effects).toEqual([rain])
  })

  it('a battle brings its own and its transition; the scene comes back with its fade', () => {
    const wet = applyShowCommand(createEmptyShow(), { type: 'GO_LIVE', scene: live([rain]) })
    const enter = { type: 'ENTER_BATTLE', effects: [fog], transition: 'iris' } as const
    const battle = applyShowCommand(wet, { ...enter, effects: [fog] })
    expect(battle).toMatchObject({ effects: [fog], transition: 'iris' })
    const back = applyShowCommand(battle, { type: 'EXIT_BATTLE' })
    expect(back).toMatchObject({ effects: [rain], effectsFadeSeconds: 3, transition: null })
  })
})
