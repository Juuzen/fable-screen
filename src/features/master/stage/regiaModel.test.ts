import { describe, expect, it } from 'vitest'

import { areaDragId, defaultSelection, planDrop, sceneDragId, stepInGrid } from './regiaModel'

const layout = {
  areaIds: ['porto', 'foresta', 'rovine'],
  openAreaId: 'porto',
  sceneIds: ['molo', 'taverna', 'faro'],
}

describe('planDrop', () => {
  it('reorders areas', () => {
    expect(planDrop(areaDragId('rovine'), areaDragId('porto'), layout)).toEqual({
      type: 'reorderAreas',
      ids: ['rovine', 'porto', 'foresta'],
    })
    expect(planDrop(areaDragId('porto'), areaDragId('rovine'), layout)).toEqual({
      type: 'reorderAreas',
      ids: ['foresta', 'rovine', 'porto'],
    })
  })

  it('reorders the scenes of the open area', () => {
    expect(planDrop(sceneDragId('faro'), sceneDragId('molo'), layout)).toEqual({
      type: 'moveScene',
      sceneId: 'faro',
      areaId: 'porto',
      index: 0,
    })
  })

  it('moves a scene dropped on another area to the end of it', () => {
    expect(planDrop(sceneDragId('faro'), areaDragId('foresta'), layout)).toMatchObject({
      type: 'moveScene',
      sceneId: 'faro',
      areaId: 'foresta',
    })
  })

  it('does nothing for drops that change nothing', () => {
    expect(planDrop(sceneDragId('faro'), null, layout)).toBeNull()
    expect(planDrop(sceneDragId('faro'), sceneDragId('faro'), layout)).toBeNull()
    expect(planDrop(sceneDragId('faro'), areaDragId('porto'), layout)).toBeNull()
    expect(planDrop(areaDragId('porto'), sceneDragId('faro'), layout)).toBeNull()
    expect(planDrop('something', areaDragId('porto'), layout)).toBeNull()
  })
})

describe('defaultSelection', () => {
  const scenes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }]

  it('picks the scene after the one on air', () => {
    expect(defaultSelection(scenes, 'a')?.id).toBe('b')
    expect(defaultSelection(scenes, 'b')?.id).toBe('c')
  })

  it('otherwise the first one not on air', () => {
    expect(defaultSelection(scenes, null)?.id).toBe('a')
    expect(defaultSelection(scenes, 'elsewhere')?.id).toBe('a')
    expect(defaultSelection(scenes, 'c')?.id).toBe('a')
  })

  it('has nothing to pick when the only scene is on air, or there is none', () => {
    expect(defaultSelection([{ id: 'a' }], 'a')).toBeNull()
    expect(defaultSelection([], null)).toBeNull()
  })
})

describe('stepInGrid', () => {
  it('walks a grid by columns and rows, stopping at the edges', () => {
    // 7 scenes in 3 columns: 0 1 2 / 3 4 5 / 6
    expect(stepInGrid(1, 'right', 7, 3)).toBe(2)
    expect(stepInGrid(1, 'down', 7, 3)).toBe(4)
    expect(stepInGrid(4, 'up', 7, 3)).toBe(1)
    expect(stepInGrid(0, 'left', 7, 3)).toBe(0)
    expect(stepInGrid(5, 'down', 7, 3)).toBe(5)
    expect(stepInGrid(6, 'right', 7, 3)).toBe(6)
  })

  it('starts from the first scene when nothing is selected', () => {
    expect(stepInGrid(-1, 'down', 7, 3)).toBe(0)
    expect(stepInGrid(-1, 'left', 0, 3)).toBeNull()
  })
})
