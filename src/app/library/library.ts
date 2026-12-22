import { LibraryDb } from '@/infra/library/libraryDb'

import { createAreaLibrary } from './areas'
import { createAssetLibrary } from './assets'
import { createEffectLibrary } from './effects'
import { createSceneLibrary } from './scenes'
import { createSettingsLibrary } from './settings'
import { createUnitLibrary } from './units'

export { AssetRejectedError, type AssetRejection, type NewAsset } from './assets'

export type Library = ReturnType<typeof createLibrary>

/** Reads and writes the preparation libraries. Everything written is validated first. */
export function createLibrary(db: LibraryDb = new LibraryDb(), now: () => number = Date.now) {
  const areas = createAreaLibrary(db, now)
  const effects = createEffectLibrary(db, now)
  const settings = createSettingsLibrary(db)
  return {
    db,
    ...createUnitLibrary(db, now),
    ...areas,
    ...createSceneLibrary(db, now, areas),
    ...createAssetLibrary(db, now, effects, settings),
    ...effects,
    ...settings,
  }
}

/** The Master's library. Only the Master window reads or writes it. */
export const library = createLibrary()
