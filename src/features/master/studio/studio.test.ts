import { describe, expect, it } from 'vitest'

import {
  ACTION_START_MS,
  addClip,
  clipFor,
  newEffect,
  stanceAt,
  StudioEffectSchema,
  type ClipSource,
} from '@/effects'
import { bodyIn, planOnStage } from '@/features/display'

import { shiftHue } from './color'
import { castSlots } from './previewCast'
import { createStudioClock } from './studioClock'
import { clampLength, rowsOf } from './studioModel'

const start = newEffect('e', 'Prova')

describe('composing an effect', () => {
  it('puts each picture where it usually goes', () => {
    const spot = (source: ClipSource) => clipFor('c', source, 0).spot
    expect(spot('px:fire/meteor')).toBe('target')
    expect(spot('px:fire/fireball')).toBe('travel')
    expect(spot('px:projectiles/muzzle-smg')).toBe('actor')
    expect(spot('field:darken')).toBe('field')
    expect(clipFor('c', 'video:v', 0, 1234)).toMatchObject({ spot: 'target', durationMs: 1230 })
  })

  it('the first picture sets the impact and when who acts steps back; the others do not', () => {
    const arrow = clipFor('a', 'px:projectiles/arrow', ACTION_START_MS)
    const one = addClip(start, arrow)
    expect(one.impactMs).toBe(ACTION_START_MS + arrow.durationMs)
    const retreat = one.clips.find((c) => c.id === 'retreat')
    expect(retreat?.startMs).toBeGreaterThan(one.impactMs)
    const two = addClip(one, clipFor('b', 'px:fire/meteor', 0))
    expect(two.impactMs).toBe(one.impactMs)
    expect(StudioEffectSchema.safeParse(two).success).toBe(true)
    expect(rowsOf(two.clips).map((r) => r.length)).toEqual([3, 1, 1])
  })

  it('keeps clips inside the longest effect', () => {
    expect(clampLength(19_000, 5000)).toBe(1000)
    expect(clampLength(0, 3)).toBe(50)
  })
})

describe('the preview', () => {
  it('places the party on the right and the enemies on the left, unless moved by hand', () => {
    const party = castSlots({ acting: 'party', targets: 3, moved: {} })
    expect(party.actor.x).toBeGreaterThan(960)
    expect(party.targets.every((s) => s.x < 960)).toBe(true)
    const enemies = castSlots({ acting: 'enemies', targets: 1, moved: { 0: { x: 40, y: 500 } } })
    expect(enemies.actor.x).toBeLessThan(960)
    expect(enemies.targets[0]).toMatchObject({ x: 40, y: 500 })
  })

  it('knows what who acts is doing at any moment', () => {
    const { actor, targets } = castSlots({ acting: 'party', targets: 1, moved: {} })
    const plan = planOnStage(start, bodyIn(actor), targets.map(bodyIn), false)
    expect(stanceAt(plan, 0)).toEqual({ forward: 0, casting: false })
    expect(stanceAt(plan, 400)).toEqual({ forward: 1, casting: true })
    expect(stanceAt(plan, plan.totalMs)).toEqual({ forward: 0, casting: false })
  })

  it('has a clock that runs, stops and goes where it is sent', () => {
    let time = 0
    const clock = createStudioClock(() => time)
    clock.play()
    time = 300
    expect(clock.now()).toBe(300)
    clock.seek(100)
    time = 350
    expect(clock.now()).toBe(150)
    clock.pause()
    time = 900
    expect(clock.now()).toBe(150)
  })
})

describe('shiftHue', () => {
  it('turns a colour around the wheel and back, and leaves greys alone', () => {
    expect(shiftHue('#ff0000', 120)).toBe('#00ff00')
    expect(shiftHue('#ff0000', 360)).toBe('#ff0000')
    expect(shiftHue('#808080', 90)).toBe('#808080')
  })
})
