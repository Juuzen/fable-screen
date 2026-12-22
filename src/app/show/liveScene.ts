import { liveQuery } from 'dexie'
import { useEffect } from 'react'
import { useStore } from 'zustand'

import { library as defaultLibrary, type Library } from '@/app/library/library'
import { showStore as defaultShowStore, type ShowStore } from '@/app/store'
import { isNarrativeScene, resolveLiveScene, type LiveScene } from '@/domain'

type Deps = { library?: Library; store?: ShowStore }

/** The snapshot a scene of the library would put on air now; null if it is not narrative. */
async function snapshotOf(sceneId: string, library: Library): Promise<LiveScene | null> {
  const [scene, defaults] = await Promise.all([
    library.getScene(sceneId),
    library.getShowDefaults(),
  ])
  if (!scene || !isNarrativeScene(scene)) return null
  return resolveLiveScene(scene, defaults, await library.audioSources(scene.audio))
}

/**
 * "Manda in onda": the scene replaces what the players see, with a crossfade. Battle scenes
 * go on the field instead (see loadEncounter). Returns whether the scene went live.
 */
export async function goLive(
  sceneId: string,
  { library = defaultLibrary, store = defaultShowStore }: Deps = {},
): Promise<boolean> {
  const scene = await snapshotOf(sceneId, library)
  if (!scene) return false
  store.getState().dispatch({ type: 'GO_LIVE', scene })
  return true
}

/**
 * Replaces the live snapshot with a newer one of the same scene. Nothing happens when another
 * scene went live meanwhile, or when nothing the players see changed.
 */
function applySnapshot(scene: LiveScene | null, store: ShowStore): void {
  const live = store.getState().show.live
  if (!scene || live?.sceneId !== scene.sceneId) return // deleted scenes stay on screen as they were
  if (JSON.stringify(scene) === JSON.stringify(live)) return
  store.getState().dispatch({ type: 'REFRESH_LIVE', scene })
}

/** Brings the live snapshot up to date with the library, once. */
export async function refreshLive({
  library = defaultLibrary,
  store = defaultShowStore,
}: Deps = {}): Promise<void> {
  const live = store.getState().show.live
  if (live) applySnapshot(await snapshotOf(live.sceneId, library), store)
}

/**
 * Keeps the player screen in step with the library: editing the live scene (or the default
 * timings) shows at once, without a new transition. Runs in the Master shell.
 */
export function useLiveSceneRefresh({
  library = defaultLibrary,
  store = defaultShowStore,
}: Deps = {}) {
  const liveId = useStore(store, (s) => s.show.live?.sceneId ?? null)

  useEffect(() => {
    if (!liveId) return
    // Reading the scene and the settings inside a live query re-runs it when either changes.
    const subscription = liveQuery(() => snapshotOf(liveId, library)).subscribe({
      next: (scene) => applySnapshot(scene, store),
      error: (error: unknown) => console.error('Live scene query failed', error),
    })
    return () => subscription.unsubscribe()
  }, [liveId, library, store])
}
