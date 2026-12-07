import { describe, expect, it } from 'vitest'

import { anchorForAlign, anchorFractions, maxTextWidth } from './textBox'

describe('text box', () => {
  it('puts the anchor on the matching edge or centre of the box', () => {
    expect(anchorFractions('top-left')).toEqual({ fx: 0, fy: 0 })
    expect(anchorFractions('center')).toEqual({ fx: 0.5, fy: 0.5 })
    expect(anchorFractions('bottom-right')).toEqual({ fx: 1, fy: 1 })
    expect(anchorFractions('bottom')).toEqual({ fx: 0.5, fy: 1 })
  })

  it('lets a text grow from the side it is aligned to', () => {
    expect(anchorForAlign('center', 'left')).toBe('left')
    expect(anchorForAlign('bottom', 'right')).toBe('bottom-right')
    expect(anchorForAlign('top-left', 'center')).toBe('top')
    expect(anchorForAlign('right', 'center')).toBe('center')
  })

  it('wraps a text before it would leave the stage', () => {
    expect(maxTextWidth(960, 'center')).toBe(1920 - 96)
    expect(maxTextWidth(1800, 'left')).toBe(320)
    expect(maxTextWidth(1000, 'right')).toBe(1000 - 96)
  })
})
