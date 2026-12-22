import { useEffect } from 'react'

import {
  battleStore as defaultBattleStore,
  showStore as defaultShowStore,
  type BattleStore,
  type ShowStore,
} from '@/app/store'

type Deps = { battleStore?: BattleStore; showStore?: ShowStore }

/**
 * The player screen follows the battle. Preparing a battle leaves the narrative scene on air;
 * starting it puts the battle on the screen; clearing the field ("End scene") gives the screen
 * back to the scene that was on before, with its crossfade. Resuming an ended battle, or
 * undoing, follows the same rule: in preparation the scene shows, otherwise the battle.
 * Returns the function that stops following.
 */
export function linkBattleToShow({
  battleStore = defaultBattleStore,
  showStore = defaultShowStore,
}: Deps = {}): () => void {
  return battleStore.subscribe((state, previous) => {
    const now = state.battle.phase
    const before = previous.battle.phase
    if (now === before) return
    const { dispatch } = showStore.getState()
    if (now === 'preparation') dispatch({ type: 'EXIT_BATTLE' })
    else if (before === 'preparation') {
      dispatch({ type: 'ENTER_BATTLE', fadeSeconds: state.battle.fadeSeconds ?? undefined })
    }
  })
}

/** Keeps the screen following the battle while the Master is open. */
export function useBattleShowLink(deps: Deps = {}) {
  const { battleStore, showStore } = deps
  useEffect(() => linkBattleToShow({ battleStore, showStore }), [battleStore, showStore])
}
