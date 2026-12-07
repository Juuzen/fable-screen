import { useBattleActions } from '@/app/store'
import type { AudioSettings } from '@/domain'

/** Changes the player screen's audio settings: track, volumes, mute. */
export function useSetAudio() {
  const { dispatch } = useBattleActions()
  return (audio: Partial<AudioSettings>) =>
    dispatch({ type: 'SET_PRESENTATION', changes: { audio } })
}
