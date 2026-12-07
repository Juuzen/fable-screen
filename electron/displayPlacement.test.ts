import { describe, expect, it } from 'vitest'

import { chooseDisplay, displayLabel, type ScreenDisplay } from './displayPlacement.js'

const bounds = { x: 0, y: 0, width: 1920, height: 1080 }
const primary: ScreenDisplay = { id: 1, label: 'Laptop', bounds }
const tv: ScreenDisplay = { id: 2, label: 'TV', bounds: { ...bounds, x: 1920 } }
const projector: ScreenDisplay = { id: 3, label: '', bounds: { ...bounds, x: 3840 } }

describe('player screen placement', () => {
  it('uses the chosen monitor', () => {
    expect(chooseDisplay([primary, tv, projector], 1, 3)).toBe(projector)
    expect(chooseDisplay([primary, tv], 1, 1)).toBe(primary)
  })

  it('falls back to the first secondary monitor when nothing (or a missing one) is chosen', () => {
    expect(chooseDisplay([primary, tv, projector], 1, null)).toBe(tv)
    expect(chooseDisplay([primary, tv], 1, 99)).toBe(tv)
  })

  it('opens as a window when there is only one monitor', () => {
    expect(chooseDisplay([primary], 1, null)).toBeNull()
  })

  it('names a monitor without a label by its position', () => {
    expect(displayLabel(tv, 1)).toBe('TV')
    expect(displayLabel(projector, 2)).toBe('Monitor 3')
  })
})
