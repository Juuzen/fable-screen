import { describe, expect, it } from 'vitest'

import { actionLoader } from '../catalog'
import { mapEffectAssets } from './assets'
import { upgradeVideoEffect } from './legacy'
import {
  ACTION_START_MS,
  createVisualClip,
  EFFECT_TYPES,
  simpleEffect,
  StudioEffectSchema,
  type StudioEffect,
} from './model'
import { pixelEffect } from './pixelEffects'
import { readyEffect, READY_EFFECTS } from './ready'
import { planEffect, positionAt, type Body } from './plan'

const body = (x: number, feetY = 700): Body => ({ x, feetY, bodyY: feetY - 100 })
const stage = { width: 1920, height: 1080 }
const HERO = body(1400)
const ORC = body(500)
const WOLF = body(300, 500)

const effect = (patch: Partial<StudioEffect> = {}): StudioEffect => ({
  ...simpleEffect('e', 'Fiamma', 'svg:fire', { durationMs: 1000, impactAt: 0.5 }),
  ...patch,
})

describe('planEffect', () => {
  it('puts the picture on every target, together, and the outcome with it', () => {
    const plan = planEffect(effect(), { actor: HERO, targets: [ORC, WOLF], stage })
    expect(plan.clips.map((c) => [c.from.x, c.startMs])).toEqual([
      [500, ACTION_START_MS],
      [300, ACTION_START_MS],
    ])
    expect(plan.impacts).toEqual([ACTION_START_MS + 500, ACTION_START_MS + 500])
    expect(plan.moves.map((m) => m.move)).toEqual(['advance', 'cast', 'retreat'])
  })

  it('goes from one target to the next when it is staggered', () => {
    const cast = { actor: HERO, targets: [ORC, WOLF, ORC], stage }
    const plan = planEffect(effect({ staggerMs: 300 }), cast)
    expect(plan.impacts.map((ms) => ms - plan.impacts[0]!)).toEqual([0, 300, 600])
    expect(new Set(plan.clips.map((c) => c.key)).size).toBe(3)
  })

  it('travels from who acts to the target, and mirrors what is drawn going right', () => {
    const arrow = createVisualClip('a', 'svg:slash', { spot: 'travel', startMs: 0, x: 50 })
    const [clip] = planEffect(effect({ clips: [arrow] }), {
      actor: HERO,
      targets: [ORC],
      stage,
    }).clips
    expect(clip).toMatchObject({ from: { x: 1350 }, to: { x: 450 }, upsideDown: true })
    expect(positionAt(clip!, 500).x).toBe(900)
    const back = planEffect(effect({ clips: [arrow] }), { actor: ORC, targets: [HERO], stage })
    expect(back.clips[0]).toMatchObject({ from: { x: 550 }, to: { x: 1450 }, upsideDown: false })
  })

  it('starts at once, without movement or transit, when nobody acts', () => {
    const clips = [...effect().clips, createVisualClip('t', 'svg:slash', { spot: 'travel' })]
    const plan = planEffect(effect({ clips }), { actor: null, targets: [ORC], stage })
    expect(plan.moves).toEqual([])
    expect(plan.clips.map((c) => c.startMs)).toEqual([0])
    expect(plan.impacts).toEqual([500])
  })
})

describe('effect files', () => {
  const old = {
    id: 'black',
    name: 'Fiamma nera',
    videoAssetId: 'vid',
    durationMs: 1200,
    impactAt: 0.4,
    scale: 1.5,
    soundAssetId: 'boom',
    updatedAt: 7,
  }

  it('turns the old video effects into compositions that play the same', () => {
    const made = StudioEffectSchema.parse(upgradeVideoEffect(old))
    expect(made).toMatchObject({ id: 'black', name: 'Fiamma nera', updatedAt: 7, multiple: false })
    expect(made.impactMs).toBe(ACTION_START_MS + 480)
    expect(made.clips).toContainEqual(
      expect.objectContaining({ source: 'video:vid', durationMs: 1200, scale: 1.5 }),
    )
    expect(made.clips).toContainEqual(
      expect.objectContaining({ kind: 'sound', assetId: 'boom', startMs: made.impactMs }),
    )
    expect(upgradeVideoEffect(made)).toBe(made)
  })

  it('loses the parts whose file is gone, and is the same object when none is', () => {
    const made = StudioEffectSchema.parse(upgradeVideoEffect(old))
    const without = (gone: string) =>
      mapEffectAssets(made, (id) => (id === gone ? null : id)).clips.map((c) => c.id)
    expect(without('vid')).toEqual(['advance', 'cast', 'retreat', 'sound'])
    expect(without('boom')).toEqual(['advance', 'cast', 'retreat', 'visual'])
    expect(mapEffectAssets(made, (id) => id)).toBe(made)
  })
})

describe('ready effects', () => {
  it('are valid, with at least one for each type', () => {
    const broken = READY_EFFECTS.filter((e) => !StudioEffectSchema.safeParse(e).success)
    expect(broken).toEqual([])
    expect(new Set(READY_EFFECTS.map((e) => e.type))).toEqual(new Set(EFFECT_TYPES))
  })

  it('use only pictures that exist', () => {
    const used = READY_EFFECTS.flatMap((e) =>
      e.clips.flatMap((c) => (c.kind === 'visual' && c.source.startsWith('px:') ? c.source : [])),
    )
    const missing = used.filter((s) => !pixelEffect(s.slice(3)) || !actionLoader(s.slice(3)))
    expect(missing).toEqual([])
  })

  it('a blow lands on the target from the side of who strikes, the dark behind it', () => {
    const slash = readyEffect('sword-slash')!
    const [right] = planEffect(slash, { actor: HERO, targets: [ORC], stage }).clips
    expect(right!.from.x).toBeGreaterThan(ORC.x)
    const [left] = planEffect(slash, { actor: ORC, targets: [HERO], stage }).clips
    expect(left!.from.x).toBeLessThan(HERO.x)
    const meteor = planEffect(readyEffect('meteor')!, { actor: HERO, targets: [ORC], stage })
    expect(meteor.clips[0]?.source).toBe('field:darken')
  })
})
