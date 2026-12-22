import { useEffect } from 'react'

import { startDisplaySync } from '@/app/sync/displaySync'
import { SYNC_CHANNEL_NAME } from '@/app/sync/protocol'
import { createEmptyBattle } from '@/domain'
import { createBroadcastChannelTransport } from '@/infra/sync/broadcastChannelTransport'

import { displayAudio, playUpdateSounds } from '../audio/displayAudio'
import { useChoreoStore } from '../choreography/choreoStore'
import { createSequencer } from '../choreography/sequencer'
import { effectOf } from '../effects/effectOf'
import { planAction } from '../effects/planAction'
import { useFxStore } from '../fx/fxStore'
import { useDisplayStore } from './displayStore'
import { useLibraryFeed } from './libraryFeed'

/**
 * Receives the battle (and its visual effects) from the Master window and hands it to the
 * sequencer, which plays actions as sequences and their sounds on impact. What is on air
 * (scene, texts, blackout) does not wait for the sequencer. Off in demo mode.
 */
export function useDisplaySync(enabled: boolean) {
  const showBattle = useDisplayStore((s) => s.showBattle)
  const setShow = useDisplayStore((s) => s.setShow)
  const pushFx = useFxStore((s) => s.push)
  const setStage = useChoreoStore((s) => s.setStage)

  useEffect(() => {
    if (!enabled) return
    // Every update goes through the sequencer, which plays actions and keeps the order.
    const sequencer = createSequencer({
      apply: (state, events) => {
        showBattle(state)
        pushFx(events)
      },
      setStage,
      shown: () => useDisplayStore.getState().battle,
      // The effects as they are now in the library, on those who are on the field now.
      plan: (action) =>
        planAction(
          action,
          effectOf(action.effect, useLibraryFeed.getState().customEffects),
          useDisplayStore.getState().battle ?? createEmptyBattle(),
        ),
      onLand: playUpdateSounds,
      onSound: (assetId, volume) => displayAudio()?.playSfx(assetId, volume),
      reducedMotion: () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
    })
    const transport = createBroadcastChannelTransport(SYNC_CHANNEL_NAME)
    const stop = startDisplaySync({
      transport,
      onState: (battle, events, show) => {
        setShow(show)
        sequencer.enqueue(battle, events)
      },
    })
    return () => {
      stop()
      transport.close()
      sequencer.dispose()
    }
  }, [enabled, showBattle, setShow, pushFx, setStage])
}
