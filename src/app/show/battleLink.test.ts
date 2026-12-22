import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'

import { createBattleStore, createShowStore, type BattleStore, type ShowStore } from '@/app/store'
import {
  createNarrativeScene,
  DEFAULT_SHOW_DEFAULTS,
  resolveLiveScene,
  type NarrativeScene,
} from '@/domain'

import { linkBattleToShow, useBattleShowLink } from './battleLink'

let battle: BattleStore
let show: ShowStore

const molo = resolveLiveScene(
  {
    ...(createNarrativeScene('molo', 'Il molo') as NarrativeScene),
    areaId: 'a',
    order: 0,
    updatedAt: 0,
  },
  DEFAULT_SHOW_DEFAULTS,
)

function prepareFight() {
  battle.getState().dispatch({
    type: 'ADD_COMBATANT',
    combatant: { id: 'goblin', name: 'Goblin', side: 'enemy', maxHp: 20 },
  })
}

beforeEach(() => {
  battle = createBattleStore({ storage: null })
  show = createShowStore({ storage: null })
  show.getState().dispatch({ type: 'GO_LIVE', scene: molo })
})

describe('the screen follows the battle', () => {
  it('keeps the scene on air while the battle is prepared, then shows the battle', () => {
    const stop = linkBattleToShow({ battleStore: battle, showStore: show })
    prepareFight()
    expect(show.getState().show.mode).toBe('scene')

    battle.getState().dispatch({ type: 'START_BATTLE' })
    expect(show.getState().show).toMatchObject({ mode: 'battle', cue: 2 })
    stop()
  })

  it('gives the screen back to the scene when the field is cleared', () => {
    const stop = linkBattleToShow({ battleStore: battle, showStore: show })
    prepareFight()
    battle.getState().dispatch({ type: 'START_BATTLE' })
    battle.getState().dispatch({ type: 'END_BATTLE', outcome: { kind: 'victory', text: '' } })
    // The outcome banner is part of the battle: the screen stays on it.
    expect(show.getState().show.mode).toBe('battle')

    battle.getState().dispatch({ type: 'END_ENCOUNTER' })
    expect(show.getState().show).toMatchObject({ mode: 'scene', live: { sceneId: 'molo' } })
    stop()
  })

  it('stays on the battle when an ended battle resumes', () => {
    const stop = linkBattleToShow({ battleStore: battle, showStore: show })
    prepareFight()
    battle.getState().dispatch({ type: 'START_BATTLE' })
    battle.getState().dispatch({ type: 'END_BATTLE', outcome: { kind: 'flee', text: '' } })
    battle.getState().dispatch({ type: 'RESUME_BATTLE' })
    expect(show.getState().show).toMatchObject({ mode: 'battle', cue: 2 })
    stop()
  })

  it('stops following when asked, and while the Master is closed', () => {
    const { unmount } = renderHook(() =>
      useBattleShowLink({ battleStore: battle, showStore: show }),
    )
    unmount()
    prepareFight()
    battle.getState().dispatch({ type: 'START_BATTLE' })
    expect(show.getState().show.mode).toBe('scene')
  })
})
