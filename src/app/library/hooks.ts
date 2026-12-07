import { useEffect } from 'react'

import { battleStore } from '@/app/store'
import {
  partyLeavingField,
  type Area,
  type BattleScene,
  type Scene,
  type ShowDefaults,
  type Unit,
  type UnitKind,
} from '@/domain'

import { library } from './library'
import { useLiveQuery } from './liveQuery'

export function useUnits(kind: UnitKind): Unit[] | undefined {
  return useLiveQuery(() => library.listUnits(kind), `units:${kind}`)
}

/** One sheet by id (null = none); undefined while loading or when it does not exist. */
export function useUnit(id: string | null): Unit | undefined {
  return useLiveQuery(
    async () => (id ? (await library.getUnits([id])).get(id) : undefined),
    `unit:${id ?? ''}`,
  )
}

/** Battle scenes by name, whatever their area: what can be loaded on the field. */
export function useBattleScenes(): BattleScene[] | undefined {
  return useLiveQuery(() => library.listBattleScenes(), 'scenes:battle')
}

/** The areas, in the GM's order. */
export function useAreas(): Area[] | undefined {
  return useLiveQuery(() => library.listAreas(), 'areas')
}

/** The scenes of an area in the GM's order (null = none). */
export function useAreaScenes(areaId: string | null): Scene[] | undefined {
  return useLiveQuery(
    async () => (areaId ? library.listScenes(areaId) : []),
    `scenes:area:${areaId ?? ''}`,
  )
}

/** How many scenes each area holds, by area id. */
export function useSceneCounts(): Record<string, number> | undefined {
  return useLiveQuery(() => library.sceneCounts(), 'scenes:counts')
}

/** One scene by id (null = none); undefined while loading or when it does not exist. */
export function useScene(id: string | null): Scene | undefined {
  return useLiveQuery(async () => (id ? library.getScene(id) : undefined), `scene:${id ?? ''}`)
}

export function useShowDefaults(): ShowDefaults | undefined {
  return useLiveQuery(() => library.getShowDefaults(), 'show-defaults')
}

/**
 * When party members leave the field (removed, scene replaced, battle ended) their sheets
 * get the PV/PM they left with. Runs in the Master shell, whatever section is open.
 */
export function usePartyWriteBack() {
  useEffect(
    () =>
      battleStore.subscribe((state, previous) => {
        if (state.battle === previous.battle) return
        const updates = partyLeavingField(previous.battle, state.battle)
        if (updates.length > 0) {
          library.writeBackParty(updates).catch((error: unknown) => {
            console.error('Could not save party PV/PM to the sheets', error)
          })
        }
      }),
    [],
  )
}
