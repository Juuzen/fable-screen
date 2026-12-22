import { useEffect } from 'react'

import {
  battleStore as defaultBattleStore,
  showStore as defaultShowStore,
  type BattleStore,
  type ShowStore,
} from '@/app/store'
import { introEndsAt } from '@/domain'

type Deps = { battleStore?: BattleStore; showStore?: ShowStore }

/**
 * Brings the fighters in when the intro track ends. The Master decides it, knowing the length
 * of the track: a Display that loads late, or none at all, does not hold the battle back.
 * After a reload of the Master it goes on from where it was. Returns the stop.
 */
export function startIntroTimer({
  battleStore = defaultBattleStore,
  showStore = defaultShowStore,
}: Deps = {}): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  const sync = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
    if (battleStore.getState().battle.phase !== 'intro') return
    const wait = introEndsAt(showStore.getState().show.audio.intro) - Date.now()
    timer = setTimeout(
      () => battleStore.getState().dispatch({ type: 'END_INTRO' }),
      Math.max(0, wait),
    )
  }
  sync()
  const unsubscribe = battleStore.subscribe((state, previous) => {
    if (state.battle.phase !== previous.battle.phase) sync()
  })
  return () => {
    unsubscribe()
    if (timer !== null) clearTimeout(timer)
  }
}

export function useIntroTimer(): void {
  useEffect(() => startIntroTimer(), [])
}
