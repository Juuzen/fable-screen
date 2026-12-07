import { useStore } from 'zustand'
import { useShallow } from 'zustand/shallow'

import { combatantsOnSide, findCombatant, type Combatant, type Side } from '@/domain'

import { createBattleStore, type BattleStoreState } from './battleStore'
import { createShowStore, type ShowStoreState } from './showStore'

export * from './battleStore'
export * from './showStore'

/**
 * The Master's authoritative battle store. Only the Master window should read or write it:
 * the Display receives state through the sync layer, never from storage.
 */
export const battleStore = createBattleStore()

export function useBattleStore<T>(selector: (state: BattleStoreState) => T): T {
  return useStore(battleStore, selector)
}

/** Commands are stable references: safe to use in effects and callbacks. */
export function useBattleActions() {
  return useBattleStore(useShallow((s) => ({ dispatch: s.dispatch, clearError: s.clearError })))
}

export function useCombatants(side: Side): Combatant[] {
  return useBattleStore(useShallow((s) => combatantsOnSide(s.battle, side)))
}

export function useCombatant(id: string): Combatant | undefined {
  return useBattleStore((s) => findCombatant(s.battle, id))
}

/**
 * The Master's authoritative "on air" state: which scene the players see, its texts, the
 * blackout. Like the battle, the Display only receives it through the sync layer.
 */
export const showStore = createShowStore()

export function useShowStore<T>(selector: (state: ShowStoreState) => T): T {
  return useStore(showStore, selector)
}
