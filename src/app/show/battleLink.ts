import { useEffect } from 'react'

import { library as defaultLibrary, type Library } from '@/app/library/library'
import {
  battleStore as defaultBattleStore,
  showStore as defaultShowStore,
  type BattleStore,
  type ShowStore,
} from '@/app/store'
import {
  defaultTrack,
  outcomeMusic,
  resolveTrack,
  type BattleState,
  type ShowCommand,
} from '@/domain'

/** The battle takes the screen, with all the encounter brings. */
export const enterBattle = (battle: BattleState): ShowCommand => ({
  type: 'ENTER_BATTLE',
  fadeSeconds: battle.fadeSeconds ?? undefined,
  audio: battle.audio,
  // Back from the scene in the middle of a fight, the intro does not play again.
  intro: battle.phase === 'intro' ? battle.intro : null,
  effects: battle.effects,
  transition: battle.transition,
})

type Deps = { battleStore?: BattleStore; showStore?: ShowStore; library?: Library }

/** The music of the ending takes over from the battle's; without one, silence. */
async function playOutcome(battle: BattleState, store: ShowStore, library: Library) {
  const { cue, mode } = store.getState().show
  if (mode !== 'battle') return
  const music = outcomeMusic(battle, await library.getSoundSettings())
  const asset = music?.assetId ? await library.getAsset(music.assetId) : undefined
  const { musicFadeSeconds } = await library.getShowDefaults()
  // The GM moved on while the library was being read.
  if (store.getState().show.cue !== cue) return
  const track =
    music && asset ? { ...resolveTrack(asset.id, asset, musicFadeSeconds), loop: music.loop } : null
  store.getState().dispatch({ type: 'PLAY_MUSIC', track })
}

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
  library = defaultLibrary,
}: Deps = {}): () => void {
  return battleStore.subscribe((state, previous) => {
    const now = state.battle.phase
    const before = previous.battle.phase
    if (now === before) return
    const { dispatch } = showStore.getState()
    if (now === 'preparation') dispatch({ type: 'EXIT_BATTLE' })
    else if (before === 'preparation') {
      dispatch(enterBattle(state.battle))
    } else if (before === 'intro') {
      dispatch({ type: 'END_INTRO' })
    } else if (now === 'ended') {
      void playOutcome(state.battle, showStore, library)
    } else {
      // Resumed: the battle's own music again.
      dispatch({ type: 'PLAY_MUSIC', track: defaultTrack(state.battle.audio) })
    }
  })
}

/** Keeps the screen following the battle while the Master is open. */
export function useBattleShowLink(deps: Deps = {}) {
  const { battleStore, showStore, library } = deps
  useEffect(
    () => linkBattleToShow({ battleStore, showStore, library }),
    [battleStore, showStore, library],
  )
}
