import { battleStore, type BattleStore } from '@/app/store'
import { resolveAudio, resolveIntro, sceneCombatants, type Encounter } from '@/domain'

import { library as defaultLibrary, type Library } from './library'

export type LoadSceneResult = { ok: boolean; missing: number }

/**
 * Puts a prepared encounter on the field: party members bring the PV/PM stored on their sheets,
 * enemies enter numbered and at full strength. The battle stays in preparation.
 */
export async function loadEncounter(
  scene: Encounter,
  {
    library = defaultLibrary,
    store = battleStore,
  }: { library?: Library; store?: BattleStore } = {},
): Promise<LoadSceneResult> {
  const ids = [...scene.partyUnitIds, ...scene.enemies.map((e) => e.unitId)]
  const units = await library.getUnits(ids)
  const { combatants, missing } = sceneCombatants(scene, units, () => crypto.randomUUID())
  const defaults = await library.getShowDefaults()
  const tracks = await library.audioSources(scene.audio)
  const introFile = scene.intro ? await library.getAsset(scene.intro.assetId) : undefined
  const transition = scene.transition ?? defaults.transition
  const result = store.getState().dispatch({
    type: 'LOAD_ENCOUNTER',
    name: scene.name,
    backgroundAssetId: scene.backgroundAssetId,
    audio: resolveAudio(scene.audio, tracks, defaults.musicFadeSeconds),
    fadeSeconds: scene.fadeSeconds ?? defaults.fadeSeconds,
    intro: resolveIntro(scene.intro, introFile, defaults.musicFadeSeconds),
    effects: scene.effects,
    transition: transition === 'none' ? null : transition,
    combatants,
  })
  return { ok: result.ok, missing: missing.length }
}
