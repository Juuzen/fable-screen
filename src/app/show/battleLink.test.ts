import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { createLibrary } from '@/app/library/library'
import { createBattleStore, createShowStore, type BattleStore, type ShowStore } from '@/app/store'
import {
  upgradeAudioPlan,
  createNarrativeScene,
  DEFAULT_SHOW_DEFAULTS,
  resolveLiveScene,
  type NarrativeScene,
} from '@/domain'

import { LibraryDb } from '@/infra/library/libraryDb'

import { startIntroTimer } from './introTimer'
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

  it('the battle brings its music, the ending its own, and the scene starts its again', async () => {
    const library = createLibrary(new LibraryDb('test-battle-link'))
    const blob = new Blob(['x'], { type: 'audio/ogg' })
    const fanfare = await library.addAsset({ name: 'Fanfara', blob, role: 'music' })
    const sounds = await library.getSoundSettings()
    sounds.outcomes.victory = { assetId: fanfare.id, loop: false }
    await library.saveSoundSettings(sounds)

    const stop = linkBattleToShow({ battleStore: battle, showStore: show, library })
    const heard = () => show.getState().show.audio.music?.assetId ?? null
    battle.getState().dispatch({
      type: 'LOAD_ENCOUNTER',
      name: 'Agguato',
      backgroundAssetId: null,
      audio: upgradeAudioPlan('war', 3),
      fadeSeconds: null,
      combatants: [],
    })
    expect(heard()).toBeNull()
    battle.getState().dispatch({ type: 'START_BATTLE' })
    expect(heard()).toBe('war')
    battle.getState().dispatch({ type: 'END_BATTLE', outcome: { kind: 'victory', text: '' } })
    await vi.waitFor(() => expect(heard()).toBe(fanfare.id))
    expect(show.getState().show.audio.music?.loop).toBe(false)
    battle.getState().dispatch({ type: 'RESUME_BATTLE' })
    expect(heard()).toBe('war')
    battle.getState().dispatch({ type: 'END_ENCOUNTER' })
    expect(heard()).toBeNull()
    stop()
    await library.db.delete()
  })

  it('with an intro, the fighters come in when it ends, after a reload too', () => {
    vi.useFakeTimers()
    const links = [linkBattleToShow({ battleStore: battle, showStore: show })]
    links.push(startIntroTimer({ battleStore: battle, showStore: show }))
    battle.getState().dispatch({
      type: 'LOAD_ENCOUNTER',
      name: 'Agguato',
      backgroundAssetId: null,
      audio: upgradeAudioPlan('war', 3),
      intro: { assetId: 'horn', volume: 100, fadeSeconds: 2, durationSeconds: 8 },
      fadeSeconds: null,
      combatants: [],
    })
    battle.getState().dispatch({ type: 'START_BATTLE' })
    expect(show.getState().show).toMatchObject({
      mode: 'battle',
      audio: { intro: { assetId: 'horn' }, music: { assetId: 'war' } },
    })
    const { run } = show.getState().show.audio.music!
    vi.advanceTimersByTime(5000)
    links.pop()!()
    links.push(startIntroTimer({ battleStore: battle, showStore: show }))
    vi.advanceTimersByTime(2999)
    expect(battle.getState().battle.phase).toBe('intro')
    vi.advanceTimersByTime(1)
    expect(battle.getState().battle.phase).toBe('active')
    // The music goes on by itself: nothing starts again.
    expect(show.getState().show.audio).toMatchObject({ intro: null, music: { run } })
    for (const stop of links) stop()
    vi.useRealTimers()
  })
})
