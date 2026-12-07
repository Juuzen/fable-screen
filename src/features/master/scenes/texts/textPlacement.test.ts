import { describe, expect, it } from 'vitest'

import { createTextOverlay } from '@/domain'

import { clampToStage, nudge, snapText } from './textPlacement'

const other = { ...createTextOverlay('other', 'Altro'), position: { x: 300, y: 200 } }

describe('snapText', () => {
  it('lands on the centre and the thirds of the stage when close enough', () => {
    // At zoom 0.5, 8 screen px are 16 stage px.
    expect(snapText({ x: 950, y: 726 }, [], { free: false, zoom: 0.5 })).toEqual({
      x: 960,
      y: 720,
      guides: { vertical: [960], horizontal: [720] },
    })
  })

  it('lines up with another text', () => {
    const snapped = snapText({ x: 305, y: 640 }, [other], { free: false, zoom: 1 })
    expect(snapped).toMatchObject({ x: 300, y: 640, guides: { vertical: [300], horizontal: [] } })
  })

  it('stays where it is when nothing is near, or with Alt held', () => {
    expect(snapText({ x: 501.4, y: 612 }, [], { free: false, zoom: 1 })).toMatchObject({
      x: 501,
      y: 612,
    })
    expect(snapText({ x: 955, y: 540 }, [], { free: true, zoom: 1 })).toEqual({
      x: 955,
      y: 540,
      guides: { vertical: [], horizontal: [] },
    })
  })

  it('never leaves the stage', () => {
    expect(snapText({ x: -40, y: 2000 }, [], { free: true, zoom: 1 })).toMatchObject({
      x: 0,
      y: 1080,
    })
    expect(clampToStage({ x: 2500, y: -3 })).toEqual({ x: 1920, y: 0 })
  })
})

describe('nudge', () => {
  it('moves by one pixel, ten with Shift, and ignores other keys', () => {
    expect(nudge({ x: 100, y: 100 }, 'ArrowLeft', false)).toEqual({ x: 99, y: 100 })
    expect(nudge({ x: 100, y: 100 }, 'ArrowDown', true)).toEqual({ x: 100, y: 110 })
    expect(nudge({ x: 100, y: 100 }, 'Enter', false)).toBeNull()
    expect(nudge({ x: 0, y: 0 }, 'ArrowUp', true)).toEqual({ x: 0, y: 0 })
  })
})
