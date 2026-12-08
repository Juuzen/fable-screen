import { describe, expect, it } from 'vitest'

import {
  enemyGrid,
  HUD_INNER_HEIGHT,
  PARTY_CARD_MIN_HEIGHT,
  PARTY_GAP,
  partySlotLayout,
} from './hudLayout'

describe('partySlotLayout', () => {
  it('keeps the full portrait card for small parties', () => {
    for (const n of [1, 2, 3, 4])
      expect(partySlotLayout(n)).toEqual({ height: 232, variant: 'card' })
  })

  it('shrinks the cards, then switches to compact rows below the minimum height', () => {
    expect(partySlotLayout(5).variant).toBe('card')
    expect(partySlotLayout(5).height).toBeGreaterThanOrEqual(PARTY_CARD_MIN_HEIGHT)
    expect(partySlotLayout(6).variant).toBe('row')
  })

  it('always fits the party inside the column', () => {
    for (let n = 1; n <= 8; n++) {
      const { height } = partySlotLayout(n)
      expect(n * height + (n - 1) * PARTY_GAP).toBeLessThanOrEqual(HUD_INNER_HEIGHT)
    }
  })
})

describe('enemyGrid', () => {
  it('stacks up to ten enemies in one column', () => {
    expect(enemyGrid(1)).toEqual({ columns: 1, rows: 1 })
    expect(enemyGrid(10)).toEqual({ columns: 1, rows: 10 })
  })

  it('splits larger groups into balanced columns', () => {
    expect(enemyGrid(11)).toEqual({ columns: 2, rows: 6 })
    expect(enemyGrid(20)).toEqual({ columns: 2, rows: 10 })
    expect(enemyGrid(21)).toEqual({ columns: 3, rows: 7 })
  })
})
