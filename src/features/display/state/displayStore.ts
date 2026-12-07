import { create } from 'zustand'

import type { BattleState, ShowState } from '@/domain'

/**
 * What the Display currently shows. It is NOT the authoritative state: the sync layer
 * (phase 4) writes snapshots here, and the choreography (phase 6) lags the battle on purpose.
 * The show (scene on air, texts, blackout) is applied as soon as it arrives.
 */
type DisplayStoreState = {
  battle: BattleState | null
  show: ShowState | null
  showBattle: (battle: BattleState | null) => void
  setShow: (show: ShowState | null) => void
}

export const useDisplayStore = create<DisplayStoreState>()((set) => ({
  battle: null,
  show: null,
  showBattle: (battle) => set({ battle }),
  setShow: (show) => set({ show }),
}))
